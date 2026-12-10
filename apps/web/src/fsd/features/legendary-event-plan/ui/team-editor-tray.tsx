import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Plus, X } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { MIN_TEAM_MEMBERS } from "@/entities/legendary-event"
import { EntityIcon } from "@/shared/ui"

import { MAX_TEAM_MEMBERS } from "../model/team-editor-draft"
import { TeamMemberCount } from "./team-member-count"

/** What both team views (the phone tray, the desktop panel) read and do. */
export interface TeamSlotsProps {
  memberUnitIds: readonly string[]
  reserveUnitId: string | null
  nameOf: (unitId: string) => string
  onRemoveMember: (unitId: string) => void
  onRemoveReserve: (unitId: string) => void
  /** The editor is picking a reserve from the list. */
  pickingReserve: boolean
  onPickReserve: (picking: boolean) => void
  /** Refused sixth members; each one replays the count's pulse. */
  pulse: number
  /** The id of the minimum message, which Save is described by. */
  needsMembersId: string
}

function Portrait({
  unitId,
  className,
  size = "portrait-sm",
}: {
  unitId: string
  className?: string
  size?: "portrait-xs" | "portrait-sm"
}) {
  return (
    <EntityIcon
      alt=""
      className={cn("rounded-md", className)}
      size={size}
      src={characterIcon(unitId as UnitId)}
    />
  )
}

/** "A team needs at least 3 characters": shown once the team has a member, read out always. */
function NeedsMembers({
  memberCount,
  id,
}: {
  memberCount: number
  id: string
}) {
  const { t } = useTranslation("legendaryEvents")
  if (memberCount >= MIN_TEAM_MEMBERS) return null
  return (
    <p
      className={cn(
        "w-full text-sm text-muted-foreground",
        memberCount === 0 && "sr-only"
      )}
      data-testid="team-editor-needs-members"
      id={id}
    >
      {t("teams.editor.needsMembers", { min: MIN_TEAM_MEMBERS })}
    </p>
  )
}

/**
 * The create team tray on a phone (create team B, feedback Dec 10), in the footer above Cancel and
 * Save: the five member slots as portraits (a tap removes that member; an empty slot is a dashed
 * outline), the reserve slot (dashed "+": a tap starts picking a reserve from the list; once set, a
 * tap removes it), the Team n/5 count, then the clear depth row with its pill (`depth`).
 */
export function TeamEditorTray({
  memberUnitIds,
  reserveUnitId,
  nameOf,
  onRemoveMember,
  onRemoveReserve,
  pickingReserve,
  onPickReserve,
  pulse,
  needsMembersId,
  depth,
}: TeamSlotsProps & {
  /** The clear depth pill. */
  depth: ReactNode
}) {
  const { t } = useTranslation("legendaryEvents")
  const empty = Math.max(0, MAX_TEAM_MEMBERS - memberUnitIds.length)
  return (
    <div
      className="flex w-full basis-full flex-col gap-2"
      data-testid="team-editor-tray"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <ul
          aria-label={t("teams.editor.members")}
          // Six 40px slots and "Team n/5" share one row at 375px.
          className="flex items-center gap-0.5"
        >
          {memberUnitIds.map((unitId) => (
            <li key={unitId}>
              <Pressable
                aria-label={t("teams.picker.remove", { name: nameOf(unitId) })}
                className="relative flex size-10 items-center justify-center rounded-md"
                data-testid="team-editor-tray-member"
                data-unit={unitId}
                onClick={() => onRemoveMember(unitId)}
              >
                <Portrait
                  className="ring-2 ring-primary"
                  size="portrait-xs"
                  unitId={unitId}
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 flex size-icon-sm items-center justify-center rounded-full bg-muted text-muted-foreground"
                >
                  <X className="size-icon-xs" />
                </span>
              </Pressable>
            </li>
          ))}
          {Array.from({ length: empty }, (_, at) => (
            <li
              aria-hidden="true"
              className="flex size-10 items-center justify-center"
              key={`empty-${at}`}
            >
              <span className="size-portrait-xs rounded-md border-2 border-dashed border-muted-foreground/30" />
            </li>
          ))}
          <li className="ml-0.5">
            {reserveUnitId ? (
              <Pressable
                aria-label={t("teams.picker.unsetReserve", {
                  name: nameOf(reserveUnitId),
                })}
                className="relative flex size-10 items-center justify-center rounded-md"
                data-testid="team-editor-tray-reserve"
                data-unit={reserveUnitId}
                onClick={() => onRemoveReserve(reserveUnitId)}
              >
                <Portrait
                  className="opacity-80 outline-2 outline-offset-1 outline-primary outline-dashed"
                  size="portrait-xs"
                  unitId={reserveUnitId}
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 flex size-icon-sm items-center justify-center rounded-full bg-muted text-muted-foreground"
                >
                  <X className="size-icon-xs" />
                </span>
              </Pressable>
            ) : (
              <Pressable
                // The label says the state, so the slot needs no pressed state.
                aria-label={t(
                  pickingReserve
                    ? "teams.editor.stopPickingReserve"
                    : "teams.editor.addReserve"
                )}
                data-picking={pickingReserve ? "true" : undefined}
                className="flex size-10 items-center justify-center rounded-md"
                data-testid="team-editor-tray-add-reserve"
                onClick={() => onPickReserve(!pickingReserve)}
              >
                <span
                  className={cn(
                    "flex size-portrait-xs items-center justify-center rounded-md border-2 border-dashed",
                    pickingReserve
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-muted-foreground/50 text-muted-foreground"
                  )}
                >
                  <Plus className="size-icon" />
                </span>
              </Pressable>
            )}
          </li>
        </ul>
        <span className="ml-auto flex shrink-0 items-center gap-1 text-sm font-medium">
          {t("teams.editor.team")}
          <TeamMemberCount count={memberUnitIds.length} pulse={pulse} />
        </span>
      </div>
      <NeedsMembers id={needsMembersId} memberCount={memberUnitIds.length} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {t("teams.editor.depthLabel")}
        </span>
        {depth}
      </div>
    </div>
  )
}

/**
 * The create team panel's members on desktop (create team B, feedback Dec 10): the Team n/5
 * heading, a row per member (portrait, name, remove) and the reserve row ("Add a reserve" starts
 * picking one from the list; once set, its row says Reserve and can be removed).
 */
export function TeamEditorPanelMembers({
  memberUnitIds,
  reserveUnitId,
  nameOf,
  onRemoveMember,
  onRemoveReserve,
  pickingReserve,
  onPickReserve,
  pulse,
  needsMembersId,
}: TeamSlotsProps) {
  const { t } = useTranslation("legendaryEvents")
  const row = (unitId: string, reserve: boolean) => (
    <li
      className={cn(
        "flex min-h-12 items-center gap-2 rounded-md border px-1.5",
        reserve
          ? "border-dashed border-primary"
          : "border-transparent bg-muted/40"
      )}
      data-reserve={reserve ? "true" : undefined}
      data-testid="team-editor-panel-member"
      data-unit={unitId}
      key={unitId}
    >
      <Portrait unitId={unitId} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {nameOf(unitId)}
      </span>
      {reserve ? (
        <span className="text-xs text-muted-foreground">
          {t("teams.reserve")}
        </span>
      ) : null}
      <IconButton
        label={t(
          reserve ? "teams.picker.unsetReserve" : "teams.picker.remove",
          {
            name: nameOf(unitId),
          }
        )}
        onClick={() =>
          reserve ? onRemoveReserve(unitId) : onRemoveMember(unitId)
        }
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <X />
      </IconButton>
    </li>
  )
  return (
    <section
      className="flex flex-col gap-2"
      data-testid="team-editor-panel-team"
    >
      <h3 className="flex items-center gap-2 text-sm font-medium">
        {t("teams.editor.team")}
        <TeamMemberCount count={memberUnitIds.length} pulse={pulse} />
      </h3>
      <ul className="flex flex-col gap-1.5">
        {memberUnitIds.map((unitId) => row(unitId, false))}
        {reserveUnitId ? row(reserveUnitId, true) : null}
      </ul>
      {reserveUnitId ? null : (
        <Button
          className={cn(
            "justify-start border-dashed",
            pickingReserve && "border-primary bg-primary/10"
          )}
          data-picking={pickingReserve ? "true" : undefined}
          data-testid="team-editor-panel-add-reserve"
          onClick={() => onPickReserve(!pickingReserve)}
          type="button"
          variant="outline"
        >
          <Plus aria-hidden="true" />
          {t(
            pickingReserve
              ? "teams.editor.stopPickingReserve"
              : "teams.editor.addReserve"
          )}
        </Button>
      )}
      <NeedsMembers id={needsMembersId} memberCount={memberUnitIds.length} />
    </section>
  )
}
