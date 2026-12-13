import { lazy } from "react"

import type { NavigationPalette } from "./navigation-palette"

type PaletteModule = { default: typeof NavigationPalette }

let loaded: PaletteModule | null = null
let loading: Promise<PaletteModule> | null = null

/**
 * Loads the list once. After it has loaded, returns a thenable that calls back at once: React's
 * lazy then renders the list in the same task as the tap that opens search (a plain promise would
 * suspend for a tick even with the chunk cached), so the field can take focus inside the gesture,
 * which iOS needs to raise the keyboard.
 */
function loadNavigationPalette(): Promise<PaletteModule> {
  if (loaded) {
    const palette = loaded
    return {
      then: (onFulfilled: (value: PaletteModule) => unknown) =>
        onFulfilled(palette),
    } as unknown as Promise<PaletteModule>
  }
  loading ??= import("./navigation-palette").then((m) => {
    loaded = { default: m.NavigationPalette }
    return loaded
  })
  return loading
}

/** Navigation search's list, loaded on first use: it carries cmdk, which the startup bundle must
 *  not (see bundle-budget.json). */
export const LazyNavigationPalette = lazy(loadNavigationPalette)

/** Starts loading the list before search opens (pointer over or focus on a search launcher). */
export function preloadNavigationPalette(): void {
  void loadNavigationPalette()
}
