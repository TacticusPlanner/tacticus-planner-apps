import type { ResourceKey } from "i18next"

/** Every English namespace on disk: `common`, `npcAbilityText/Foehammer`, … */
export const englishNamespaces: readonly string[]

export function readEnglishNamespace(namespace: string): ResourceKey
