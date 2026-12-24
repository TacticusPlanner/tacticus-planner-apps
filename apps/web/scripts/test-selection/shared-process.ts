import fs from "node:fs"
import path from "node:path"

/** Any `vi` helper but `vi.fn`: mocked modules, spies, stubs and fake timers reach past their file. */
const REACHES_PAST_ITS_FILE =
  /\bvi\s*\.\s*(?!fn\b)[a-zA-Z]+|@vitest-environment/

/** Whether a test file must run in a process of its own rather than in one it shares. */
export function needsOwnProcess(source: string): boolean {
  return REACHES_PAST_ITS_FILE.test(source)
}

/** The node tests under `roots` that need their own process, as paths relative to `webRoot`. */
export function testsWithOwnProcess(
  webRoot: string,
  roots: readonly string[]
): string[] {
  return roots
    .flatMap((root) =>
      fs
        .readdirSync(path.join(webRoot, root), {
          recursive: true,
          encoding: "utf8",
        })
        .filter((file) => /\.test\.(?:ts|mjs)$/.test(file))
        .map((file) => path.join(root, file).replaceAll("\\", "/"))
    )
    .filter((file) =>
      needsOwnProcess(fs.readFileSync(path.join(webRoot, file), "utf8"))
    )
}
