// The real i18next instance every test runs against: English resources, no HTTP backend, no
// Suspense. `setup.ts` substitutes it for the app's `@/shared/config/i18n/i18n`.
//
// The files are read from disk, not imported: every test file loads this module, so an import would
// make `vitest --changed` run every test for one changed word. The tests a changed text can break are
// found by their literals instead (scripts/test-selection/text-changes.ts).
//
// Top-level namespaces (`en/<ns>.json`) are loaded up front. The per-id rules-text namespaces in
// subdirectories (`en/npcAbilityText/Foehammer.json` is `npcAbilityText/Foehammer`, several hundred
// files) load on request through a small backend, as the app's HTTP backend does. A namespace with no
// English file fails to load.
import i18n from "i18next"
import type { BackendModule } from "i18next"
import { initReactI18next } from "react-i18next"

import { englishNamespaces, readEnglishNamespace } from "./locale-files.mjs"

const nestedNamespaces = new Set(
  englishNamespaces.filter((namespace) => namespace.includes("/"))
)
const en = Object.fromEntries(
  englishNamespaces
    .filter((namespace) => !nestedNamespaces.has(namespace))
    .map((namespace) => [namespace, readEnglishNamespace(namespace)])
)

/** Every `<language>/<namespace>` the backend was asked for, in order (tests may clear it). */
export const requestedNamespaces: string[] = []

let held: (() => void)[] | undefined
/**
 * Forgets the nested namespaces earlier tests loaded, then holds every backend read until the
 * returned release is called: the "still downloading" state.
 */
export function holdNamespaceLoads(): () => void {
  const { state } = i18n.services.backendConnector as {
    state: Record<string, number | undefined>
  }
  for (const namespace of nestedNamespaces) {
    i18n.removeResourceBundle("en", namespace)
    state[`en|${namespace}`] = undefined
  }
  held = []
  return () => {
    const queued = held ?? []
    held = undefined
    for (const read of queued) read()
  }
}

const nestedBackend: BackendModule = {
  type: "backend",
  init() {},
  read(language, namespace, callback) {
    if (held) {
      held.push(() => nestedBackend.read(language, namespace, callback))
      return
    }
    requestedNamespaces.push(`${language}/${namespace}`)
    if (language !== "en" || !nestedNamespaces.has(namespace)) {
      callback(new Error(`no file for ${language}/${namespace}`), false)
      return
    }
    // Answered later, as a download is.
    void Promise.resolve().then(() => {
      callback(null, readEnglishNamespace(namespace))
    })
  },
}

void i18n
  .use(nestedBackend)
  .use(initReactI18next)
  .init({
    resources: { en },
    partialBundledLanguages: true,
    lng: "en",
    fallbackLng: "en",
    defaultNS: "common",
    ns: Object.keys(en),
    initAsync: false,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  })

export { i18n }
