import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, MoreHorizontal, Pencil, X } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Spinner } from "@workspace/ui/components/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { guildQueries } from "@/entities/guild"
import { apiIssue } from "@/shared/api"
import { formatRelativeTime } from "@/shared/lib"
import { ConfirmationDialog } from "@/shared/ui"

import { toRows, needsSecondLeader } from "../model/guild-player-rows"
import type { GuildPlayerRow } from "../model/guild-player-rows"
import { useGuildPlayerActions } from "../model/use-guild-player-actions"
import type { GuildPlayerActions } from "../model/use-guild-player-actions"
import { GuildPlayerNameDialog } from "./guild-player-name-editor"
import type { NameDrafts } from "./guild-player-name-editor"

type Pending = { kind: "confirm" | "reject"; row: GuildPlayerRow } | null

/**
 * Guild Settings' Players card (spec: guild-member-management), for callers with `canManageMembers`
 * only: the caller renders it under that flag, so the request is never made otherwise. Desktop is a
 * table whose Actions column holds Set name, which edits in place, and the claim decisions; mobile is
 * a card per player, with the name edited in a dialog.
 */
export function GuildPlayersCard() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const players = useQuery(guildQueries.players())
  const actions = useGuildPlayerActions()
  const [drafts, setDrafts] = useState<NameDrafts>({})
  const [pending, setPending] = useState<Pending>(null)
  const [confirmAllOpen, setConfirmAllOpen] = useState(false)
  const [showFormer, setShowFormer] = useState(false)

  // A caller who lost the right to manage members: the guild's flags then hide this card.
  useEffect(() => {
    if (apiIssue(players.error, "guildVerificationRequired")) {
      void queryClient.invalidateQueries({
        queryKey: guildQueries.current().queryKey,
      })
    }
  }, [players.error, queryClient])

  const rows = players.data ? toRows(players.data.players) : null
  const confirmAllRows = rows?.current.filter((row) => row.inConfirmAll) ?? []

  const decide = async () => {
    if (!pending) return
    // The outcome, success or not, shows in the card's notice.
    await (pending.kind === "confirm"
      ? actions.confirm(pending.row)
      : actions.reject(pending.row))
    setPending(null)
  }

  const requestConfirm = (row: GuildPlayerRow) =>
    row.confirmAsks
      ? setPending({ kind: "confirm", row })
      : void actions.confirm(row)

  return (
    <Card data-testid="guild-players">
      <CardHeader>
        <CardTitle>{t("guild.players.title")}</CardTitle>
        <CardDescription>{t("guild.players.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {players.isPending ? (
          <div
            aria-label={t("guild.players.loading")}
            className="flex flex-col gap-2"
            role="status"
          >
            {[0, 1, 2, 3].map((row) => (
              <Skeleton className="h-12 w-full" key={row} />
            ))}
          </div>
        ) : players.isError || !rows ? (
          <div className="flex flex-col items-start gap-2" role="alert">
            <p className="text-sm text-destructive">
              {t("guild.players.loadError")}
            </p>
            <Button
              onClick={() => void players.refetch()}
              size="sm"
              variant="outline"
            >
              {t("guild.players.retry")}
            </Button>
          </div>
        ) : (
          <>
            {needsSecondLeader(rows.current) ? (
              <p
                className="text-sm text-muted-foreground"
                data-testid="guild-players-second-leader"
              >
                {t("guild.players.secondLeader")}
              </p>
            ) : null}

            <Notice actions={actions} />

            <div>
              <Button
                data-testid="guild-players-confirm-all"
                disabled={confirmAllRows.length === 0}
                onClick={() => setConfirmAllOpen(true)}
                variant="outline"
              >
                {t("guild.players.confirmAll.button")}
              </Button>
            </div>

            <PlayerList
              actions={actions}
              drafts={drafts}
              isMobile={isMobile}
              onConfirm={requestConfirm}
              onReject={(row) => setPending({ kind: "reject", row })}
              rows={rows.current}
              setDrafts={setDrafts}
              testId={isMobile ? "guild-players-cards" : "guild-players-table"}
            />

            {rows.former.length > 0 ? (
              <div className="flex flex-col gap-2">
                <Button
                  aria-expanded={showFormer}
                  className="self-start"
                  data-testid="guild-players-former-toggle"
                  onClick={() => setShowFormer((open) => !open)}
                  variant="ghost"
                >
                  {showFormer
                    ? t("guild.players.formerHide")
                    : t("guild.players.former", { count: rows.former.length })}
                </Button>
                {showFormer ? (
                  <PlayerList
                    actions={actions}
                    allRows={rows.current}
                    drafts={drafts}
                    isMobile={isMobile}
                    onConfirm={requestConfirm}
                    onReject={(row) => setPending({ kind: "reject", row })}
                    rows={rows.former}
                    setDrafts={setDrafts}
                    testId="guild-players-former"
                  />
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </CardContent>

      <ConfirmationDialog
        cancelLabel={t("common.cancel")}
        confirmLabel={
          pending?.kind === "reject"
            ? t("guild.players.reject.submit")
            : t("guild.players.confirmAsk.submit")
        }
        confirmVariant={pending?.kind === "reject" ? "destructive" : "default"}
        data-testid="guild-players-decision-dialog"
        description={
          pending?.kind === "reject"
            ? t("guild.players.reject.description")
            : t(
                pending?.row.warning === "duplicate"
                  ? "guild.players.confirmAsk.duplicate"
                  : "guild.players.confirmAsk.differs"
              )
        }
        onCancel={() => setPending(null)}
        onConfirm={() => void decide()}
        open={pending !== null}
        pending={pending ? actions.busy.has(pending.row.playerId) : false}
        title={
          pending?.kind === "reject"
            ? t("guild.players.reject.title", {
                player: labelOf(pending.row, t("guild.players.unknownPlayer")),
              })
            : t("guild.players.confirmAsk.title", {
                player: pending
                  ? labelOf(pending.row, t("guild.players.unknownPlayer"))
                  : "",
              })
        }
      />

      <ConfirmationDialog
        cancelLabel={t("common.cancel")}
        confirmLabel={t("guild.players.confirmAll.submit")}
        confirmVariant="default"
        data-testid="guild-players-confirm-all-dialog"
        description={t("guild.players.confirmAll.description")}
        onCancel={() => setConfirmAllOpen(false)}
        onConfirm={() =>
          void actions
            .confirmAll(confirmAllRows)
            .then(() => setConfirmAllOpen(false))
        }
        open={confirmAllOpen}
        pending={confirmAllRows.some((row) => actions.busy.has(row.playerId))}
        title={t("guild.players.confirmAll.title", {
          count: confirmAllRows.length,
        })}
      >
        <ul
          className="flex flex-col gap-1 text-sm"
          data-testid="guild-players-confirm-all-preview"
        >
          {confirmAllRows.map((row) => (
            <li key={row.playerId}>
              {row.maskedId ?? labelOf(row, t("guild.players.unknownPlayer"))}
              {row.claim?.tacticusName ? (
                <span className="text-muted-foreground">
                  {" "}
                  → {row.claim.tacticusName}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </ConfirmationDialog>
    </Card>
  )
}

function Notice({ actions }: { actions: GuildPlayerActions }) {
  const { t } = useTranslation()
  const notice = actions.notice
  if (!notice) return null
  const text =
    notice.kind === "claimChanged"
      ? t("guild.players.claimChanged")
      : notice.kind === "actionError"
        ? t("guild.players.actionError")
        : t("guild.players.confirmAll.result", {
            confirmed: notice.confirmed,
            skipped: notice.skipped,
          })
  return (
    <p
      className={
        notice.kind === "confirmedAll" ? "text-sm" : "text-sm text-destructive"
      }
      data-testid="guild-players-notice"
      role={notice.kind === "confirmedAll" ? "status" : "alert"}
    >
      {text}
    </p>
  )
}

type ListProps = {
  rows: GuildPlayerRow[]
  /** The current members, for the duplicate-name warning when naming a former player. */
  allRows?: GuildPlayerRow[]
  actions: GuildPlayerActions
  drafts: NameDrafts
  setDrafts: (update: (drafts: NameDrafts) => NameDrafts) => void
  isMobile: boolean
  onConfirm: (row: GuildPlayerRow) => void
  onReject: (row: GuildPlayerRow) => void
  testId: string
}

type LayoutProps = ListProps & { onName: (row: GuildPlayerRow) => void }

/** The players as a table, or cards on phones; either names a player in one dialog. */
function PlayerList(props: ListProps) {
  const [naming, setNaming] = useState<GuildPlayerRow | null>(null)
  const { setDrafts } = props
  const onName = (row: GuildPlayerRow) => {
    // Starts the draft, or resumes one a closed dialog kept.
    setDrafts((current) =>
      row.playerId in current
        ? current
        : { ...current, [row.playerId]: row.assignedName ?? "" }
    )
    setNaming(row)
  }
  return (
    <>
      {props.isMobile ? (
        <PlayerCards {...props} onName={onName} />
      ) : (
        <PlayerTable {...props} onName={onName} />
      )}
      <GuildPlayerNameDialog
        compareRows={props.allRows ?? props.rows}
        drafts={props.drafts}
        onClose={() => setNaming(null)}
        onSave={(row, name) => props.actions.saveName(row, name)}
        row={naming}
        setDrafts={setDrafts}
      />
    </>
  )
}

function PlayerTable({
  rows,
  actions,
  onConfirm,
  onReject,
  onName,
  testId,
}: LayoutProps) {
  const { t } = useTranslation()
  return (
    <Table data-testid={testId}>
      <TableHeader>
        <TableRow>
          <TableHead>{t("guild.players.columns.player")}</TableHead>
          <TableHead>{t("guild.players.columns.role")}</TableHead>
          <TableHead>{t("guild.players.columns.level")}</TableHead>
          <TableHead>{t("guild.players.columns.claim")}</TableHead>
          <TableHead>
            <span className="sr-only">
              {t("guild.players.columns.actions")}
            </span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow data-testid="guild-player-row" key={row.playerId}>
            <TableCell className="align-top">
              <PlayerLabel row={row} />
            </TableCell>
            <TableCell className="align-top">
              {row.role ? t(roleKey(row.role)) : null}
            </TableCell>
            <TableCell className="align-top tabular-nums">
              {row.level}
            </TableCell>
            <TableCell className="align-top">
              <ClaimText row={row} />
            </TableCell>
            <TableCell className="w-12 text-right align-top">
              <PlayerActions
                actions={actions}
                onConfirm={onConfirm}
                onName={onName}
                onReject={onReject}
                row={row}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function PlayerCards({
  rows,
  actions,
  onConfirm,
  onReject,
  onName,
  testId,
}: LayoutProps) {
  const { t } = useTranslation()
  return (
    <ul className="flex flex-col gap-3" data-testid={testId}>
      {rows.map((row) => (
        <li
          className="flex flex-col gap-2 rounded-2xl border p-3 text-sm"
          data-testid="guild-player-card"
          key={row.playerId}
        >
          <div className="flex items-start justify-between gap-2">
            <PlayerLabel row={row} />
            <div className="flex shrink-0 items-center gap-1">
              {row.role ? (
                <Badge variant="outline">{t(roleKey(row.role))}</Badge>
              ) : null}
              <PlayerActions
                actions={actions}
                onConfirm={onConfirm}
                onName={onName}
                onReject={onReject}
                row={row}
              />
            </div>
          </div>
          {row.level !== null ? (
            <span className="text-muted-foreground">
              {t("guild.players.columns.level")}: {row.level}
            </span>
          ) : null}
          <ClaimText row={row} />
        </li>
      ))}
    </ul>
  )
}

function PlayerLabel({ row }: { row: GuildPlayerRow }) {
  const { t, i18n } = useTranslation()
  const lastHit = row.lastHitAt
    ? formatRelativeTime(Date.parse(row.lastHitAt), i18n.language)
    : null
  return (
    <div className="flex flex-col">
      <span className="font-medium">
        {row.label ?? t("guild.players.unknownPlayer")}
      </span>
      {row.maskedId && row.label !== row.maskedId ? (
        <span className="text-xs text-muted-foreground">{row.maskedId}</span>
      ) : null}
      {row.status === "former" ? (
        <span className="text-xs text-muted-foreground">
          {lastHit
            ? t("guild.players.lastHit", { time: lastHit })
            : t("guild.players.noLastHit")}
        </span>
      ) : null}
    </div>
  )
}

function ClaimText({ row }: { row: GuildPlayerRow }) {
  const { t } = useTranslation()
  if (row.status === "former") return null
  const claim = row.claim
  // A confirmed claim's method follows its status on the same line, muted.
  const method =
    claim?.state === "verified" && claim.method
      ? t(`guild.players.method.${claim.method}`)
      : null
  const lines: ReactNode[] = [
    <>
      {t(`guild.players.status.${row.status}`)}
      {method ? (
        <span className="text-muted-foreground"> · {method}</span>
      ) : null}
    </>,
  ]
  if (claim && claim.state !== "verified") {
    lines.push(
      claim.tacticusName
        ? t("guild.players.tacticusName", { name: claim.tacticusName })
        : t("guild.players.tacticusNameUnknown")
    )
  }
  if (row.hint === "namesMatch") lines.push(t("guild.players.hint.namesMatch"))
  if (row.hint === "setsName")
    lines.push(t("guild.players.hint.setsName", { name: claim?.tacticusName }))
  return (
    <div
      className="flex flex-col gap-0.5 text-sm"
      data-testid="guild-player-claim"
    >
      {lines.map((line, index) => (
        <span
          className={index === 0 ? undefined : "text-muted-foreground"}
          key={index}
        >
          {line}
        </span>
      ))}
      {row.warning ? (
        <span className="text-destructive" data-testid="guild-player-warning">
          {row.warning === "differs"
            ? t("guild.players.warning.differs", {
                assigned: row.assignedName,
                tacticus: claim?.tacticusName,
              })
            : t("guild.players.warning.duplicate")}
        </span>
      ) : null}
    </div>
  )
}

/**
 * A player's actions in one "…" menu (ui-style-guide rule 14): Set or Edit name, Confirm claim while one is
 * pending, and Reject last as the destructive item.
 */
function PlayerActions({
  row,
  actions,
  onName,
  onConfirm,
  onReject,
}: {
  row: GuildPlayerRow
  actions: GuildPlayerActions
  onName: (row: GuildPlayerRow) => void
  onConfirm: (row: GuildPlayerRow) => void
  onReject: (row: GuildPlayerRow) => void
}) {
  const { t } = useTranslation()
  const busy = actions.busy.has(row.playerId)
  const name = labelOf(row, t("guild.players.unknownPlayer"))
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={t("guild.players.actions.more", { player: name })}
          className="pointer-coarse:size-12"
          disabled={busy}
          size="icon-sm"
          variant="ghost"
        >
          {busy ? <Spinner /> : <MoreHorizontal />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onName(row)}>
          <Pencil />
          {row.assignedName
            ? t("guild.players.actions.editName")
            : t("guild.players.actions.setName")}
        </DropdownMenuItem>
        {row.canConfirm ? (
          <DropdownMenuItem onSelect={() => onConfirm(row)}>
            <Check />
            {t("guild.players.actions.confirm")}
          </DropdownMenuItem>
        ) : null}
        {row.canReject ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => onReject(row)}
              variant="destructive"
            >
              <X />
              {t("guild.players.actions.reject")}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const ROLE_KEYS = {
  Leader: "guild.roles.leader",
  CoLeader: "guild.roles.coLeader",
  Officer: "guild.roles.officer",
  Member: "guild.roles.member",
} as const

function roleKey(role: NonNullable<GuildPlayerRow["role"]>) {
  return ROLE_KEYS[role]
}

function labelOf(row: GuildPlayerRow, unknown: string) {
  return row.label ?? unknown
}
