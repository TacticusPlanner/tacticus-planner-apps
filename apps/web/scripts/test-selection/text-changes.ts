// Which tests a change to the English texts can break. The test setup reads the locale files from disk
// (src/test/i18n-instance.ts), so they are not in Vitest's module graph; if they were, one changed
// word would select every test. Instead a test file is selected when one of its literals holds the old
// text, or matches only one of the old and the new text. What this misses (a text built from parts, a
// text only counted) still fails in the full run on main.

/** One text that changed; `after` is undefined when the key is gone. */
export interface TextChange {
  before: string
  after: string | undefined
}

/** A string or regular expression literal of a test file. */
export type TestLiteral = string | RegExp

const MIN_LITERAL_LENGTH = 3

function flatten(node: unknown, path = ""): [key: string, text: string][] {
  if (typeof node === "string") return [[path, node]]
  if (typeof node !== "object" || node === null) return []
  return Object.entries(node).flatMap(([key, child]) =>
    flatten(child, `${path}.${key}`)
  )
}

/** The changed and removed texts between two versions of a locale file; new texts break no test. */
export function textChanges(before: unknown, after: unknown): TextChange[] {
  const old = flatten(before)
  const next = new Map(flatten(after))
  const oldKeys = new Set(old.map(([key]) => key))
  const added = new Set(
    [...next].filter(([key]) => !oldKeys.has(key)).map(([, text]) => text)
  )
  return old.flatMap(([key, text]) => {
    const replacement = next.get(key)
    if (replacement === text) return []
    // The same text under another key: renamed, still on screen.
    if (replacement === undefined && added.has(text)) return []
    return [{ before: text, after: replacement }]
  })
}

function toRegExp(source: string, flags: string): RegExp | undefined {
  try {
    // No `g` or `y`: they would make `test` remember its position.
    return new RegExp(source, flags.replaceAll(/[gy]/g, ""))
  } catch {
    return undefined
  }
}

/** The literals of a test file. Prettier writes every string that holds no `"` in double quotes. */
export function testLiterals(source: string): TestLiteral[] {
  const strings = [
    ...source.matchAll(/"((?:[^"\\\n]|\\.)+)"|`((?:[^`\\]|\\.)+)`/g),
    ...source.matchAll(/'((?:[^"'\\\n]|\\.)*"(?:[^'\\\n]|\\.)*)'/g),
  ].flatMap((match) => {
    const [, quoted, template] = match as (string | undefined)[]
    const text = quoted ?? template
    return text ? [text.replaceAll(/\\(["'`])/g, "$1")] : []
  })
  const patterns = [
    ...source.matchAll(
      /(?<=[(,=:[{?]\s*)\/((?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+)\/([a-z]*)/g
    ),
  ].flatMap(([, pattern = "", flags = ""]) => toRegExp(pattern, flags) ?? [])
  return [...strings, ...patterns].filter(
    (literal) =>
      (typeof literal === "string" ? literal.trim() : literal.source).length >=
      MIN_LITERAL_LENGTH
  )
}

/** `{{count}}`, `$t(key)`, `<1>` tags and `${…}`: what a text or a template literal fills in. */
const PLACEHOLDER = /\{\{[^}]*\}\}|\$t\([^)]*\)|\$\{[^}]*\}/g
const TAG = /<[^>]*>/g
/** Stands for any filled-in value or number, so "3 shards" meets "{{count}} shards". */
const FILLED = "1"

function normalize(text: string): string {
  return text
    .replaceAll(TAG, "")
    .replaceAll(PLACEHOLDER, FILLED)
    .replaceAll(/\d+(?:[.,]\d+)*/g, FILLED)
    .replaceAll(/\s+/g, " ")
    .trim()
}

const escapeRegExp = (text: string) =>
  text.replaceAll(/[$()*+./?[\\\]^{|}]/g, String.raw`\$&`)

/**
 * Finds the whole text in a longer string, with any value in its placeholders. Undefined when the text
 * says too little to look for.
 */
function wholeText(text: string): RegExp | undefined {
  const parts = text.replaceAll(TAG, "").trim().split(PLACEHOLDER)
  if (parts.join("").trim().length < MIN_LITERAL_LENGTH) return undefined
  const pattern = parts
    .map((part) => escapeRegExp(part).replaceAll(/\s+/g, String.raw`\s+`))
    .join("[^]*?")
  return new RegExp(
    String.raw`(?<![\p{L}\p{N}])${pattern}(?![\p{L}\p{N}])`,
    "u"
  )
}

/**
 * Whether a string can stand for a part of a text on screen. A single lowercase word is nearly always an
 * id or a key ("goal", "sync"), which long texts contain by chance.
 */
const isWording = (literal: string) => /\s|^\p{Lu}/u.test(literal)

/** Tells whether a literal is a part of the text, or a pattern that matches it. */
function partOf(text: string | undefined): (literal: TestLiteral) => boolean {
  if (text === undefined) return () => false
  const plain = normalize(text)
  const filled = text.replaceAll(TAG, "").replaceAll(PLACEHOLDER, FILLED)
  return (literal) =>
    typeof literal === "string"
      ? isWording(literal) && plain.includes(normalize(literal))
      : literal.test(filled)
}

/** Whether one of `changes` can turn a test holding `literals` red. */
export function isAffectedByTexts(
  literals: readonly TestLiteral[],
  changes: readonly TextChange[]
): boolean {
  return changes.some(({ before, after }) => {
    const whole = wholeText(before)
    const partOfBefore = partOf(before)
    const partOfAfter = partOf(after)
    return literals.some(
      (literal) =>
        (typeof literal === "string" && whole?.test(literal)) ||
        partOfBefore(literal) !== partOfAfter(literal)
    )
  })
}
