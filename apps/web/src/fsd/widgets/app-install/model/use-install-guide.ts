import { useRef, useState } from "react"

import { useAnalyticsActions } from "@/shared/analytics"

import { promptInstall } from "./install-prompt-store"
import type { InstallPromptOutcome } from "./install-prompt-store"
import type { AppInstallState } from "./use-app-install"

export type AppInstallSource = "homeCard" | "accountMenu" | "search"

/** Open state of the install guide plus the two ways in: the guide itself, and the browser's
 *  one-tap prompt. Both report which surface they came from: `source`, unless the guide was opened
 *  from another one (the account control hosts it for the account menu and search). */
export function useInstallGuide(
  source: AppInstallSource,
  install: Pick<AppInstallState, "platform" | "canPrompt">
) {
  const { captureEvent } = useAnalyticsActions()
  const [guideOpen, setGuideOpen] = useState(false)
  const openedFrom = useRef(source)

  const openGuide = (from: AppInstallSource = source) => {
    openedFrom.current = from
    captureEvent({
      type: "app_install_guide_opened",
      source: from,
      platform: install.platform,
      canPrompt: install.canPrompt,
    })
    setGuideOpen(true)
  }

  const runPrompt = async (): Promise<InstallPromptOutcome> => {
    const outcome = await promptInstall()
    if (outcome !== "unavailable") {
      captureEvent({
        type: "app_install_prompt_answered",
        source: openedFrom.current,
        outcome,
      })
    }
    return outcome
  }

  return { guideOpen, setGuideOpen, openGuide, runPrompt }
}
