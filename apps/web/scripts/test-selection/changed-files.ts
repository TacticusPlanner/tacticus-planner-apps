import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

import { isAffectedByTexts, testLiterals, textChanges } from "./text-changes.ts"

const ENGLISH_TEXTS = /^apps\/web\/public\/locales\/en\/.+\.json$/
const WEB_TESTS = /^apps\/web\/(?:src|scripts)\/.+\.test\.(?:tsx?|mjs)$/

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  })

/** Vitest's `VCSProvider` options this provider reads. */
interface ChangedFilesOptions {
  root: string
  changedSince?: string | boolean
}

/**
 * What `vitest --changed` counts as changed: what Git reports, plus the test files a changed English
 * text can break (see text-changes.ts). Vitest then runs every test that imports one of them.
 */
export const changedFiles = {
  findChangedFiles({
    root,
    changedSince,
  }: ChangedFilesOptions): Promise<string[]> {
    const repository = git(root, "rev-parse", "--show-toplevel").trim()
    const list = (...args: string[]) =>
      git(repository, ...args)
        .split("\0")
        .filter((file) => file !== "")

    const base =
      typeof changedSince === "string"
        ? git(repository, "merge-base", changedSince, "HEAD").trim()
        : "HEAD"
    // The working tree against the base covers committed, staged and unstaged changes at once.
    const changed = [
      ...list("diff", "--name-only", "--no-renames", "-z", base),
      ...list("ls-files", "-z", "--others", "--exclude-standard"),
    ]

    const inBase = new Set(
      list("ls-tree", "-r", "--name-only", "-z", base, "apps/web/public")
    )
    const readNow = (file: string): unknown => {
      const absolute = path.join(repository, file)
      return fs.existsSync(absolute)
        ? JSON.parse(fs.readFileSync(absolute, "utf8"))
        : undefined
    }
    const texts = changed
      .filter((file) => ENGLISH_TEXTS.test(file) && inBase.has(file))
      .flatMap((file) =>
        textChanges(
          JSON.parse(git(repository, "show", `${base}:${file}`)),
          readNow(file)
        )
      )
    const tests =
      texts.length === 0
        ? []
        : list("ls-files", "-z", "apps/web").filter(
            (file) =>
              WEB_TESTS.test(file) &&
              fs.existsSync(path.join(repository, file)) &&
              isAffectedByTexts(
                testLiterals(
                  fs.readFileSync(path.join(repository, file), "utf8")
                ),
                texts
              )
          )

    return Promise.resolve(
      [...new Set([...changed, ...tests])].map((file) =>
        path.join(repository, file)
      )
    )
  },
}
