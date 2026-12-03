import { createContext, useContext } from "react"

import { storedPreference } from "@/shared/lib"

/**
 * Whether the caller's own hits are highlighted (the "You" chips, tinted rows and ringed spread dots),
 * remembered per device; turned off to share a screenshot or a saved card without them.
 */
export const HIGHLIGHT_ME = storedPreference("guildRaid", "highlightMe")

export const HighlightMeContext = createContext(true)

export const useHighlightMe = () => useContext(HighlightMeContext)
