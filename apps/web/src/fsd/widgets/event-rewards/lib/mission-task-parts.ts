import { allianceIcon, gameModeTokenIcon } from "@workspace/game-catalog"

import { pickGameTextForm } from "./event-mission-text"

import { styleIcon } from "@/shared/ability-text"

/** A piece of a mission task's text: plain words, or a stressed one (the target, a mode, a keyword)
 *  with the game icon that goes in front of it. */
export type MissionTaskPart =
  | { kind: "text"; text: string }
  | { kind: "strong"; text: string; iconUrl?: string }

const GAME_MODE_ICONS: Partial<Record<string, string>> = {
  PvP: gameModeTokenIcon("arena"),
  Survival: gameModeTokenIcon("survival"),
  SyncPVP: gameModeTokenIcon("tournamentArena"),
  Waves: gameModeTokenIcon("onslaught"),
}

function parameterIcon(
  name: string,
  parameters: Readonly<Record<string, string | readonly string[]>>
): string | undefined {
  if (name === "FACTION_TRAIT" && typeof parameters.factionTrait === "string") {
    return allianceIcon(parameters.factionTrait)
  }
  if (name === "GAME_MODE" && typeof parameters.gameMode === "string") {
    return GAME_MODE_ICONS[parameters.gameMode]
  }
  return undefined
}

const TOKEN = /<style=["']?([^"'>]+)["']?>([\s\S]*?)<\/style>|\{\[(\w+)\]\}/g
const PLACEHOLDER = /\{\[(\w+)\]\}/g

/**
 * A task's game text split into parts: the target, the filled parameters and the game's styled
 * keywords stressed (with their icon where the game has one), the rest plain. A placeholder without a
 * value stays as written, as `fillGameText` leaves it.
 */
export function missionTaskParts(
  template: string,
  values: Readonly<Record<string, string>>,
  parameters: Readonly<Record<string, string | readonly string[]>>,
  count: number
): MissionTaskPart[] {
  const text = pickGameTextForm(template, count)
  const fill = (value: string) =>
    value.replaceAll(
      PLACEHOLDER,
      (placeholder, name: string) => values[name] ?? placeholder
    )
  const parts: MissionTaskPart[] = []
  const push = (part: MissionTaskPart) => {
    if (part.text === "") return
    const previous = parts.at(-1)
    if (part.kind === "text" && previous?.kind === "text") {
      previous.text += part.text
    } else {
      parts.push(part)
    }
  }
  let cursor = 0
  for (const match of text.matchAll(TOKEN)) {
    push({ kind: "text", text: text.slice(cursor, match.index) })
    const [whole, styleName, styled, placeholder] = match
    if (styleName !== undefined && styled !== undefined) {
      push({
        kind: "strong",
        text: fill(styled),
        iconUrl: styleIcon(styleName),
      })
    } else if (placeholder !== undefined && placeholder in values) {
      push({
        kind: "strong",
        text: values[placeholder] ?? "",
        iconUrl: parameterIcon(placeholder, parameters),
      })
    } else {
      push({ kind: "text", text: whole })
    }
    cursor = match.index + whole.length
  }
  push({ kind: "text", text: text.slice(cursor) })
  return parts
}
