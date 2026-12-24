// Plain JavaScript with its types beside it (locale-files.d.mts): `src` is type-checked for the
// browser, without Node's types.
import fs from "node:fs"
import path from "node:path"

const directory = path.resolve(import.meta.dirname, "../../public/locales/en")

export const englishNamespaces = fs
  .readdirSync(directory, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replaceAll("\\", "/").replace(/\.json$/, ""))

export function readEnglishNamespace(namespace) {
  return JSON.parse(
    fs.readFileSync(path.join(directory, `${namespace}.json`), "utf8")
  )
}
