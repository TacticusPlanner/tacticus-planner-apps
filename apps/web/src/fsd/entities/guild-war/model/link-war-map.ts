import { useSyncExternalStore } from "react"
import type { LinkGuildWarMap } from "@workspace/link-extractor"

import { isLocalStorageEvent, safeStorage, storageKeys } from "@/shared/lib"

/** The live war as the last game file showed it, kept on this device only (never sent). */
export interface StoredLinkWarMap {
  map: LinkGuildWarMap
  /** When the file was written. */
  fileWrittenAt: string
}

const STORAGE_KEY = storageKeys.userGuildWarLinkMap

let cached: { raw: string | null; value: StoredLinkWarMap | null } = {
  raw: null,
  value: null,
}

function parse(raw: string | null): StoredLinkWarMap | null {
  if (!raw) return null
  try {
    // Checked field by field: an older or hand-edited record may lack any of them.
    const parsed = JSON.parse(raw) as {
      fileWrittenAt?: unknown
      map?: {
        gameWarId?: unknown
        ours?: { zones?: unknown }
        enemy?: { zones?: unknown }
      }
    } | null
    return parsed &&
      typeof parsed.fileWrittenAt === "string" &&
      typeof parsed.map?.gameWarId === "string" &&
      Array.isArray(parsed.map.ours?.zones) &&
      Array.isArray(parsed.map.enemy?.zones)
      ? (parsed as StoredLinkWarMap)
      : null
  } catch {
    return null
  }
}

/** The stored war map, null when none (or none readable) is stored. */
export function readLinkWarMap(): StoredLinkWarMap | null {
  const raw = safeStorage.get(STORAGE_KEY)
  if (raw !== cached.raw) cached = { raw, value: parse(raw) }
  return cached.value
}

const listeners = new Set<() => void>()

function onStorage(event: StorageEvent) {
  if (isLocalStorageEvent(event) && (event.key === STORAGE_KEY || !event.key)) {
    for (const listener of listeners) listener()
  }
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener("storage", onStorage)
  }
}

/** Keeps the war map of a synced file, replacing the one before. */
export function saveLinkWarMap(stored: StoredLinkWarMap): void {
  safeStorage.set(STORAGE_KEY, JSON.stringify(stored))
  for (const listener of listeners) listener()
}

/** The stored war map, updated when a sync (here or in another tab) replaces it. */
export function useLinkWarMap(): StoredLinkWarMap | null {
  return useSyncExternalStore(subscribe, readLinkWarMap, () => null)
}
