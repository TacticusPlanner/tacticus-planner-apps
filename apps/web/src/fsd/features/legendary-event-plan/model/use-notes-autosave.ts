import { useCallback, useEffect, useRef, useState } from "react"

import type { PlanMutationOutcome } from "@/entities/legendary-event"

/** How long typing must pause before the notes save. */
const NOTES_AUTOSAVE_MS = 800

export type NotesSaveStatus = "idle" | "saving" | "saved" | "error"

/**
 * Planner-only notes save as they are typed (ui-style-guide rule 3 save model, audit E5): each
 * change restarts a short timer, a pause or leaving the field saves the draft, and leaving the page
 * saves a draft still waiting. The draft stays local until its save lands, so the box never jumps
 * back while a save is in flight, and a failed save keeps it for the next try.
 */
export function useNotesAutosave(
  stored: string,
  save: (draft: string) => Promise<PlanMutationOutcome>
) {
  // `null` while nothing is typed: the box then shows the stored notes (and follows a reload).
  const [draft, setDraft] = useState<string | null>(null)
  const [status, setStatus] = useState<NotesSaveStatus>("idle")
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<string | null>(null)
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })

  const flush = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    const text = pending.current
    if (text === null) return
    pending.current = null
    setStatus("saving")
    void saveRef.current(text).then((outcome) => {
      // A conflict reloads the plan (with its toast); the draft stays for the next save.
      if (outcome === "error" || outcome === "conflict") {
        // Keep it waiting, so leaving the box (or the page) tries again, unless newer typing is.
        if (pending.current === null) pending.current = text
        setStatus("error")
        return
      }
      setStatus(outcome === "skipped" ? "idle" : "saved")
      // Typing that went on during the save keeps its newer draft.
      setDraft((current) => (current === text ? null : current))
    })
  }, [])

  const change = useCallback(
    (text: string) => {
      setDraft(text)
      pending.current = text
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = setTimeout(flush, NOTES_AUTOSAVE_MS)
    },
    [flush]
  )

  // Leaving the page saves a draft still waiting for its pause.
  useEffect(() => flush, [flush])

  return { value: draft ?? stored, status, change, flush }
}
