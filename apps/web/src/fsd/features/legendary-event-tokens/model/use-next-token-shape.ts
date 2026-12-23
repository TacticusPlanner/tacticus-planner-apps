import { useEffect, useState } from "react"

import { readPreference, storedPreference, writePreference } from "@/shared/lib"

import type { TokenPlanView } from "../lib/token-plan-view"

/** What the Next token card holds, which sets its height: a planned token with Up next, a bonus
 *  attempt with its other tries, or an empty state. */
export type NextTokenShape = "token" | "bonus" | "empty"

/** The shape each event's card last had on this device, by event id. */
const SHAPES = storedPreference("legendaryEvents", "nextTokenShapes")

/** The card's shape once its plan has settled; null while it loads or couldn't be read. */
export function nextTokenShape(view: TokenPlanView): NextTokenShape | null {
  if (view.kind !== "ready") return null
  if (view.next) return "token"
  return view.bonus ? "bonus" : "empty"
}

/**
 * The shape to draw while the token plan loads: the one this event's card last had, else a planned
 * token (the common one). A tall skeleton over an empty state would pull Run status up the screen
 * when the plan arrives, and a short one over a token would push it down.
 */
export function useNextTokenShape(
  eventId: string,
  view: TokenPlanView
): NextTokenShape {
  // Read once per event page: the shape only matters until the first plan arrives.
  const [remembered] = useState(() => readShapes()[eventId] ?? "token")
  const shape = nextTokenShape(view)
  useEffect(() => {
    if (shape === null) return
    const shapes = readShapes()
    if (shapes[eventId] !== shape)
      writePreference(SHAPES, { ...shapes, [eventId]: shape })
  }, [eventId, shape])
  return shape ?? remembered
}

function readShapes(): Partial<Record<string, NextTokenShape>> {
  const stored = readPreference(SHAPES)
  if (typeof stored !== "object" || stored === null) return {}
  return Object.fromEntries(
    Object.entries(stored).filter((entry): entry is [string, NextTokenShape] =>
      isShape(entry[1])
    )
  )
}

function isShape(value: unknown): value is NextTokenShape {
  return value === "token" || value === "bonus" || value === "empty"
}
