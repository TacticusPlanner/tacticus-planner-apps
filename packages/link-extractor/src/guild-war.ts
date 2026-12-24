import { guildWarEventSchema, guildWarModuleSchema } from "./guild-war-schemas"
import type {
  GuildWarLogRaw,
  GuildWarLogUnitRaw,
  GuildWarModule,
  GuildWarSlotRaw,
  GuildWarTeam,
  GuildWarZoneRaw,
} from "./guild-war-schemas"
import { liveEventsSchema } from "./schemas"

// Reads the live Guild War out of the game file. Other players' ids and names are only compared
// here (to find the player's own guild member and the slots they beat); none of them leave this
// module, neither in the section sent to the API nor in the war map kept on the device.

export type LinkGuildWarUnit = {
  unitId: string
  progressionIndex: number
  /** Null for a Machine of War. */
  rank: number | null
}

export type LinkGuildWarEnemyUnit = {
  unitId: string
  progressionIndex: number
  rank: number | null
  healthMax: number | null
  /** Whether this attack killed it; null when the file can't tell (it was dead before the
   *  battle, or the battle has left the log). */
  killed: boolean | null
}

export type LinkGuildWarAttack = {
  /** Stable across files: zone type, half and slot, plus the battle time for a lost attack. */
  key: string
  result: "won" | "lost"
  /** The zone type (`Armoury`, `Trenches1` …), which is the catalog's zone id. */
  zoneId: string
  /** Row 0 is the Frontline trenches. */
  row: number
  column: number
  slot: number
  attackedAt: string | null
  /** The player's lineup, known only while the battle is among the file's last five. */
  characters: LinkGuildWarUnit[] | null
  mow: LinkGuildWarUnit | null
  lostUnitIds: string[] | null
  enemy: {
    characters: LinkGuildWarEnemyUnit[]
    mow: LinkGuildWarEnemyUnit | null
    buffs: { id: string; count: number }[]
    boardId: string | null
  }
}

/** The `guildWar` section without the season, which the app reads from the catalog. */
export type LinkGuildWarSection = {
  hash: string
  gameWarId: string
  startsOn: string
  endsOn: string
  battlefieldLevel: number
  tokensLeft: number
  usedUnitIds: string[]
  attacks: LinkGuildWarAttack[]
}

export type LinkGuildWarMapUnit = {
  unitId: string
  progressionIndex: number
  rank: number | null
  maxHp: number | null
  remainingHp: number
  power: number | null
}

export type LinkGuildWarMapSlot = {
  slot: number
  units: LinkGuildWarMapUnit[]
  mow: { unitId: string; progressionIndex: number; power: number | null } | null
  attempts: number
  unitsLost: number
  defeated: boolean
  defeatedByYou: boolean
  inBattle: boolean
}

export type LinkGuildWarMapZone = {
  row: number
  column: number
  /** Null for an enemy zone not revealed yet. */
  zoneType: string | null
  boardId: string | null
  revealed: boolean
  buffs: { id: string; count: number }[]
  halves: { yours: boolean; slots: LinkGuildWarMapSlot[] }[]
}

export type LinkGuildWarMapSide = {
  score: number | null
  tokensLeft: number | null
  tokensTotal: number | null
  zones: LinkGuildWarMapZone[]
}

/** Both front lines as the file shows them, for the device only (never sent). */
export type LinkGuildWarMap = {
  gameWarId: string
  startsOn: string
  endsOn: string
  battlefieldLevel: number
  maxAttempts: number | null
  tokensLeft: number
  /** Whether the player's own guild member was found by in-game name (needed for wins and
   *  My defense). */
  youFound: boolean
  boards: { zoneType: string; boardId: string; spawnPointsSet: number }[]
  ours: LinkGuildWarMapSide
  enemy: LinkGuildWarMapSide
}

export type LinkGuildWarRead = {
  section: Omit<LinkGuildWarSection, "hash">
  map: LinkGuildWarMap
}

type Read =
  | { status: "absent" | "formatChanged"; value: null }
  | { status: "found"; value: LinkGuildWarRead }

const absent = { status: "absent", value: null } as const
const formatChanged = { status: "formatChanged", value: null } as const

const iso = (ms: number) => new Date(ms).toISOString()
const byText = (a: string, b: string) => a.localeCompare(b)

/** The member of `team` whose in-game name is `playerName`, when exactly one is. */
function ownUserId(
  team: GuildWarTeam,
  playerName: string | null
): string | null {
  if (!playerName) return null
  const matches = team.guildWarGuildData.members.filter(
    (member) => member.displayName === playerName
  )
  return matches.length === 1 ? matches[0]!.userId : null
}

const halvesOf = (zone: GuildWarZoneRaw) =>
  [zone.zonePart1, zone.zonePart2].flatMap((part, half) =>
    part ? [{ part, half }] : []
  )

function buffCounts(zone: GuildWarZoneRaw): { id: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const buff of zone.activeZoneBuffs ?? []) {
    counts.set(buff.buffId, (counts.get(buff.buffId) ?? 0) + 1)
  }
  return [...counts.keys()]
    .toSorted(byText)
    .map((id) => ({ id, count: counts.get(id)! }))
}

type PlacedZone = { zone: GuildWarZoneRaw; row: number; column: number }

function placedZones(team: GuildWarTeam): PlacedZone[] {
  return team.defendingFrontLine.warZones.flatMap((cells, row) =>
    cells.map((zone, column) => ({ zone, row, column }))
  )
}

/** The slot's defenders. A dead one's killer comes from the attack's battle log: without it, the
 *  file can't tell this attack's kill from an earlier one's (`killed: null`). */
function enemyUnits(
  slot: GuildWarSlotRaw,
  log: GuildWarLogRaw | undefined
): LinkGuildWarEnemyUnit[] {
  const fought = new Map(log?.defender.units.map((unit) => [unit.unitId, unit]))
  return slot.defendingUnits.map((unit) => ({
    unitId: unit.unitInfo.id,
    progressionIndex: unit.unitInfo.progressionIndex ?? 0,
    rank: unit.unitInfo.rank ?? 0,
    healthMax: unit.maxHp || null,
    killed: log
      ? killedIn(fought.get(unit.unitInfo.id))
      : unit.remainingHp
        ? false
        : null,
  }))
}

/** Whether a defender died in the logged battle: it started it alive and ended it dead. Null when
 *  it was already dead (or the log does not list it). */
function killedIn(unit: GuildWarLogUnitRaw | undefined): boolean | null {
  if (!unit || unit.remainingHPBefore === undefined) return null
  return unit.remainingHPAfter === undefined
}

function enemyMow(slot: GuildWarSlotRaw): LinkGuildWarEnemyUnit | null {
  const mow = slot.defendingMachineOfWar?.unitInfo
  return mow
    ? {
        unitId: mow.id,
        progressionIndex: mow.progressionIndex ?? 0,
        rank: null,
        healthMax: null,
        killed: false,
      }
    : null
}

const sameUnits = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length &&
  a.toSorted(byText).every((id, index) => id === b.toSorted(byText)[index])

type SlotRef = { placed: PlacedZone; half: number; slot: number }

/** The enemy slot a battle log was fought on: in its zone, the half the defender holds, the slot
 *  whose defenders are the log's. */
function logSlot(
  log: GuildWarLogRaw,
  zones: ReadonlyMap<string, PlacedZone>
): SlotRef | null {
  const placed = zones.get(log.zone.id)
  if (!placed) return null
  const defenders = log.defender.units.map((unit) => unit.unitId)
  for (const { part, half } of halvesOf(placed.zone)) {
    if (log.defender.userId && part.occupiedByUserId !== log.defender.userId)
      continue
    const slot = part.warZoneSlots.findIndex((candidate) =>
      sameUnits(
        candidate.defendingUnits.map((unit) => unit.unitInfo.id),
        defenders
      )
    )
    if (slot >= 0) return { placed, half, slot }
  }
  return null
}

const slotKey = ({ placed, half, slot }: SlotRef) =>
  `${placed.zone.warZoneType}:${half}:${slot}`

function lineup(log: GuildWarLogRaw) {
  const characters = log.attacker.units.map((unit) => ({
    unitId: unit.unitId,
    progressionIndex: unit.progressionIndex ?? 0,
    rank: unit.rank ?? 0,
  }))
  const mow = log.attacker.machineOfWar
  return {
    characters: characters.length > 0 ? characters.slice(0, 5) : null,
    mow:
      mow && characters.length > 0
        ? {
            unitId: mow.unitId,
            progressionIndex: mow.progressionIndex ?? 0,
            rank: null,
          }
        : null,
    lostUnitIds:
      characters.length > 0
        ? log.attacker.units
            .filter((unit) => unit.remainingHPAfter === undefined)
            .map((unit) => unit.unitId)
        : null,
    attackedAt: iso(log.createdOn),
  }
}

function readAttacks(
  module: GuildWarModule,
  enemy: GuildWarTeam,
  you: string | null
): LinkGuildWarAttack[] {
  if (!you) return []
  const boards = module.config.zoneTypeConfigs
  const placed = placedZones(enemy)
  const byZoneId = new Map(placed.map((entry) => [entry.zone.zoneId, entry]))

  const target = (ref: SlotRef) => {
    const zoneId = ref.placed.zone.warZoneType!
    return {
      zoneId,
      row: ref.placed.row,
      column: ref.placed.column,
      slot: ref.slot,
      boardId: boards[zoneId]?.boardId ?? null,
      buffs: buffCounts(ref.placed.zone),
    }
  }

  // The player's own battles still in the log, newest first, on the slot they were fought on.
  const logs = (module.activityLogs ?? [])
    .filter(
      (log) => log.type === "battleFinished" && log.attacker.userId === you
    )
    .toSorted((a, b) => b.createdOn - a.createdOn)
    .flatMap((log) => {
      const ref = logSlot(log, byZoneId)
      return ref?.placed.zone.warZoneType ? [{ log, ref }] : []
    })

  const attacks: LinkGuildWarAttack[] = []
  const winLogs = new Set<GuildWarLogRaw>()
  for (const entry of placed) {
    if (!entry.zone.warZoneType) continue
    for (const { part, half } of halvesOf(entry.zone)) {
      part.warZoneSlots.forEach((slot, index) => {
        if (slot.defeatedByUserId !== you) return
        const ref = { placed: entry, half, slot: index }
        const key = slotKey(ref)
        // The newest own battle on a slot the player beat is the win.
        const log = logs.find((candidate) => slotKey(candidate.ref) === key)
        if (log) winLogs.add(log.log)
        const { boardId, buffs, ...where } = target(ref)
        attacks.push({
          key,
          result: "won",
          ...where,
          ...(log
            ? lineup(log.log)
            : {
                characters: null,
                mow: null,
                lostUnitIds: null,
                attackedAt: null,
              }),
          enemy: {
            characters: enemyUnits(slot, log?.log),
            mow: enemyMow(slot),
            buffs,
            boardId,
          },
        })
      })
    }
  }

  for (const { log, ref } of logs) {
    if (winLogs.has(log)) continue
    const slot = (
      ref.half === 0 ? ref.placed.zone.zonePart1 : ref.placed.zone.zonePart2
    )?.warZoneSlots[ref.slot]
    if (!slot) continue
    const { boardId, buffs, ...where } = target(ref)
    attacks.push({
      key: `${slotKey(ref)}:${log.createdOn}`,
      result: "lost",
      ...where,
      ...lineup(log),
      enemy: {
        characters: enemyUnits(slot, log),
        mow: enemyMow(slot),
        buffs,
        boardId,
      },
    })
  }

  return attacks.toSorted((a, b) => byText(a.key, b.key))
}

function mapSlot(slot: GuildWarSlotRaw, index: number, you: string | null) {
  const mow = slot.defendingMachineOfWar
  return {
    slot: index,
    units: slot.defendingUnits.map((unit) => ({
      unitId: unit.unitInfo.id,
      progressionIndex: unit.unitInfo.progressionIndex ?? 0,
      rank: unit.unitInfo.rank ?? 0,
      maxHp: unit.maxHp ?? null,
      remainingHp: unit.remainingHp ?? 0,
      power: unit.power ?? null,
    })),
    mow: mow
      ? {
          unitId: mow.unitInfo.id,
          progressionIndex: mow.unitInfo.progressionIndex ?? 0,
          power: mow.power ?? null,
        }
      : null,
    attempts: slot.attemptNumber ?? 0,
    unitsLost: slot.unitsLost ?? 0,
    defeated: slot.defeatedByUserId !== undefined,
    defeatedByYou: you !== null && slot.defeatedByUserId === you,
    inBattle:
      slot.activeEncounter !== undefined && slot.activeEncounter !== null,
  }
}

function mapSide(
  team: GuildWarTeam,
  boards: GuildWarModule["config"]["zoneTypeConfigs"],
  you: string | null
): LinkGuildWarMapSide {
  return {
    score: team.currentScore ?? null,
    tokensLeft: team.totalAttemptsLeft ?? null,
    tokensTotal: team.totalMaxAttempts ?? null,
    zones: placedZones(team).map(({ zone, row, column }) => ({
      row,
      column,
      zoneType: zone.warZoneType ?? null,
      boardId: zone.warZoneType
        ? (boards[zone.warZoneType]?.boardId ?? null)
        : null,
      revealed: zone.warZoneType !== undefined && zone.revealed !== false,
      buffs: buffCounts(zone),
      halves: halvesOf(zone).map(({ part }) => ({
        yours: you !== null && part.occupiedByUserId === you,
        slots: part.warZoneSlots.map((slot, index) =>
          mapSlot(slot, index, you)
        ),
      })),
    })),
  }
}

/** The live Guild War of `liveEvents`, or absent when the file has none (between wars). */
export function readGuildWar(
  file: Record<string, unknown>,
  playerName: string | null
): Read {
  if (file.liveEvents === undefined) return absent
  const liveEvents = liveEventsSchema.safeParse(file.liveEvents)
  if (!liveEvents.success) return formatChanged

  const raw = liveEvents.data.liveEvents.find(
    (event) =>
      Array.isArray(event.modules) &&
      event.modules.some(
        (entry: unknown) =>
          typeof entry === "object" &&
          entry !== null &&
          (entry as { module?: { type?: unknown } }).module?.type ===
            "guildWarEvent"
      )
  )
  if (!raw) return absent

  const event = guildWarEventSchema.safeParse(raw)
  if (!event.success) return formatChanged
  const moduleRaw = event.data.modules.find(
    (entry) => entry.module.type === "guildWarEvent"
  )?.module
  const parsed = guildWarModuleSchema.safeParse(moduleRaw)
  if (!parsed.success || event.data.endsOn <= event.data.startsOn) {
    return formatChanged
  }

  const module = parsed.data
  const ours =
    module.personalState.teamIndex === 1 ? module.team1 : module.team2
  const enemy =
    module.personalState.teamIndex === 1 ? module.team2 : module.team1
  const you = ownUserId(ours, playerName)
  const boards = module.config.zoneTypeConfigs
  const startsOn = iso(event.data.startsOn)
  const endsOn = iso(event.data.endsOn)
  const tokensLeft = module.personalState.attemptsLeft ?? 0
  const battlefieldLevel = module.battlefieldLevel ?? 0

  return {
    status: "found",
    value: {
      section: {
        gameWarId: event.data.liveEventId,
        startsOn,
        endsOn,
        battlefieldLevel,
        tokensLeft,
        usedUnitIds: [
          ...new Set(module.personalState.exhaustedUnits ?? []),
        ].toSorted(byText),
        attacks: readAttacks(module, enemy, you),
      },
      map: {
        gameWarId: event.data.liveEventId,
        startsOn,
        endsOn,
        battlefieldLevel,
        maxAttempts: module.config.maxAttempts ?? null,
        tokensLeft,
        youFound: you !== null,
        boards: Object.entries(boards)
          .map(([zoneType, config]) => ({
            zoneType,
            boardId: config.boardId,
            spawnPointsSet: config.spawnPointsSet ?? 0,
          }))
          .toSorted((a, b) => byText(a.zoneType, b.zoneType)),
        ours: mapSide(ours, boards, you),
        enemy: mapSide(enemy, boards, you),
      },
    },
  }
}
