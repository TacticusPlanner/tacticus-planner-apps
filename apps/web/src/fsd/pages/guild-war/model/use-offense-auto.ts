import { useState } from "react"

import { useLinkWarMap } from "@/entities/guild-war/war"
import { linkPlatform, useLinkAutoSync } from "@/features/player-data-sync"
import { isTacticusLinkEnabled } from "@/shared/config"

import { linkMapOf } from "./link-war"
import { offenseView, useOffenseMode } from "./offense-mode"
import type { OffenseMode } from "./offense-mode"
import type { GuildWar } from "./types"

/**
 * Offense's Auto mode state: the saved mode, the quiet Link sync while Auto is on (Windows with
 * Link only), the war map kept on this device for this war, how the page treats the war, and the
 * Link dialog that turning Auto on opens.
 */
export function useOffenseAuto(war: GuildWar | null) {
  // Auto mode needs Link, which runs on Windows only.
  const linkAvailable = isTacticusLinkEnabled && linkPlatform() === "windows"
  const [mode, setMode] = useOffenseMode()
  const sync = useLinkAutoSync(linkAvailable && mode === "auto")
  const warMap = linkMapOf(useLinkWarMap(), war)
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)
  const view = offenseView({
    mode,
    linkAvailable,
    status: sync.status,
    synced: Boolean(war?.sync),
  })
  const changeMode = (next: OffenseMode) => {
    setMode(next)
    // Turning Auto on shows Link's state (running, file age) and syncs from there.
    if (next === "auto") setLinkDialogOpen(true)
  }
  return {
    linkAvailable,
    mode,
    changeMode,
    sync,
    warMap,
    view,
    linkDialogOpen,
    setLinkDialogOpen,
  }
}
