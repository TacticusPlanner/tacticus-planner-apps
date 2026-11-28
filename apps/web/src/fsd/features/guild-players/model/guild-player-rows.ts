import type {
  GuildClaimReference,
  GuildPlayer,
  GuildPlayerClaim,
  GuildRole,
} from "@/entities/guild"

/** Where a player's claim stands, as the card shows it. */
export type GuildPlayerStatus =
  "noAccount" | "verified" | "pending" | "rejected" | "former"

/** Why a pending claim waits, beyond "pending". */
export type GuildPlayerHint =
  "namesMatch" | "setsName" | "unknownUntilSync" | null

export type GuildPlayerWarning = "differs" | "duplicate" | null

/** One player as both layouts render it (spec: guild-member-management). Pure, so the table, the
 *  cards and Confirm all's preview can never disagree. */
export type GuildPlayerRow = {
  playerId: string
  /** The assigned name, else the synced Tacticus name of a claim not rejected, else the masked id;
   *  null for a player known only from old hits. */
  label: string | null
  maskedId: string | null
  assignedName: string | null
  lastHitAt: string | null
  role: GuildRole | null
  level: number | null
  status: GuildPlayerStatus
  claim: GuildPlayerClaim | null
  reference: GuildClaimReference | null
  hint: GuildPlayerHint
  warning: GuildPlayerWarning
  canConfirm: boolean
  /** Confirming asks first: the names differ or are duplicated. */
  confirmAsks: boolean
  canReject: boolean
  /** Part of Confirm all: pending, without an assigned name, not the caller's own. */
  inConfirmAll: boolean
}

const LEADERS: GuildRole[] = ["Leader", "CoLeader"]

export function toRow(player: GuildPlayer): GuildPlayerRow {
  const member = player.member
  const claim = member?.claim ?? null
  const status: GuildPlayerStatus = !member
    ? "former"
    : !claim
      ? "noAccount"
      : claim.state
  const isLeader = member ? LEADERS.includes(member.role) : false
  const warning: GuildPlayerWarning =
    claim && claim.state !== "verified"
      ? claim.nameMatch === "differs" || claim.nameMatch === "duplicate"
        ? claim.nameMatch
        : null
      : null
  const hint: GuildPlayerHint =
    claim?.state !== "pending"
      ? null
      : claim.nameMatch === "matches" && isLeader
        ? "namesMatch"
        : claim.nameMatch === "noAssignedName" && claim.tacticusName
          ? "setsName"
          : !claim.tacticusName
            ? "unknownUntilSync"
            : null
  const canConfirm =
    !!claim &&
    !claim.isCaller &&
    (claim.state === "pending" || claim.state === "rejected")

  return {
    playerId: player.playerId,
    label:
      player.assignedName ??
      (claim?.state === "rejected" ? null : claim?.tacticusName) ??
      player.maskedTacticusUserId,
    maskedId: player.maskedTacticusUserId,
    assignedName: player.assignedName,
    lastHitAt: player.lastHitAt,
    role: member?.role ?? null,
    level: member?.level ?? null,
    status,
    claim,
    reference:
      member && claim
        ? {
            guildMemberId: member.guildMemberId,
            profileClaimId: claim.profileClaimId,
          }
        : null,
    hint,
    warning,
    canConfirm,
    confirmAsks: canConfirm && warning !== null,
    canReject: !!claim && claim.canReject,
    inConfirmAll:
      !!claim &&
      !claim.isCaller &&
      claim.state === "pending" &&
      claim.nameMatch === "noAssignedName",
  }
}

/** Current members in the API's order, then former players. */
export function toRows(players: GuildPlayer[]) {
  const rows = players.map(toRow)
  return {
    current: rows.filter((row) => row.status !== "former"),
    former: rows.filter((row) => row.status === "former"),
  }
}

function normalize(name: string) {
  return name.trim().normalize("NFC").toLocaleUpperCase("en-US")
}

/** Whether another current member already has `name`, which turns automatic matching off for both. */
export function isDuplicateName(
  rows: GuildPlayerRow[],
  playerId: string,
  name: string
) {
  if (!name.trim()) return false
  const wanted = normalize(name)
  return rows.some(
    (row) =>
      row.playerId !== playerId &&
      row.status !== "former" &&
      row.assignedName !== null &&
      normalize(row.assignedName) === wanted
  )
}

/** The caller is the only confirmed Leader or Co-Leader: they should confirm a second one. */
export function needsSecondLeader(rows: GuildPlayerRow[]) {
  return rows.every(
    (row) =>
      row.status !== "verified" ||
      row.role === null ||
      !LEADERS.includes(row.role) ||
      row.claim?.isCaller === true
  )
}

export const GUILD_PLAYER_NAME_MAX = 50
