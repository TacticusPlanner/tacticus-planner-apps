import { lazy, Suspense } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { deploySlotsIcon, energyIcon, powerIcon } from "@workspace/game-catalog"
import type { CampaignBattleStorageModel } from "@workspace/game-catalog"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { toById, useCatalogDataset } from "@/shared/local-data"
import {
  CampaignLocationName,
  EntityIcon,
  HintLines,
  HintTrigger,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import { useCampaignBattleTarget } from "../model/campaign-battle-dialog-store"
import type {
  CampaignBattleDialogStore,
  CampaignBattleTarget,
} from "../model/campaign-battle-dialog-store"
import { campaignEnemyTiles } from "../model/campaign-enemy-tiles"
import type { EnemyNpcs } from "../model/enemy-tile"
import type { CampaignRewardFormatSource } from "./campaign-battle-rewards"
import { EnemyList } from "./enemy-list"

// The board (its grid and the board ids) loads with the dialog's content, not with Home and Today.
const BattleBoardPicture = lazy(async () => ({
  default: (await import("./board-map")).BattleBoardPicture,
}))

// So do the rewards tables.
const CampaignBattleRewards = lazy(async () => ({
  default: (await import("./campaign-battle-rewards")).CampaignBattleRewards,
}))

/** The copy namespaces the dialog reads beyond the preloaded `common`, `dailies` and `library`: the
 *  board (`battleBoard`), the enemy tiles' level and detail (`legendaryEvents`, `progression`), the
 *  NPC names and their stats. */
const BATTLE_DIALOG_NAMESPACES = [
  "battleBoard",
  "legendaryEvents",
  "progression",
  "npcs",
  "factions",
  "damageTypes",
  "traits",
] as const

/**
 * A campaign location's battle, opened by tapping a planned raid location (V1's expandable raid
 * location) or a battle on the Library's campaign page: its energy cost, unit slots and enemy power
 * (each explained in a hint a tap opens), its board (beside the enemies on desktop, above them on a
 * phone) and the enemies it fields with their level, then its rewards when the host formats them,
 * from the `campaign-battles`, `battle-boards` and `npcs` reads. A centered dialog on desktop; full
 * screen on a phone, where Previous / Next sit in the footer within thumb reach.
 */
/** Previous / Next through the battles of the campaign the dialog was opened from, and where the
 *  open battle sits among them ("3 of 33"). A step is missing at the first or last battle. */
interface CampaignBattleNavigation {
  previousLabel: string
  nextLabel: string
  onPrevious?: () => void
  onNext?: () => void
  position?: string
}

export function CampaignBattleDialog({
  target,
  onClose,
  navigation,
  RewardFormat,
}: {
  target: CampaignBattleTarget | null
  onClose: () => void
  /** Set by a host that lists the campaign's battles (the Library's campaign page). */
  navigation?: CampaignBattleNavigation
  /** Names the battle's rewards and gives their icons (`WithEventRewardFormat`). It renders only
   *  while a battle is open, so its copy and catalogs load with the dialog, not the page. Without it
   *  the dialog lists no rewards. */
  RewardFormat?: CampaignRewardFormatSource
}) {
  // Loads the copy without suspending: the dialog re-renders once it is ready.
  useTranslation(BATTLE_DIALOG_NAMESPACES, { useSuspense: false })
  const isMobile = useIsMobile()
  const title = target ? <CampaignLocationName {...target.title} /> : null
  const onOpenChange = (open: boolean) => {
    if (!open) onClose()
  }

  return (
    <ResponsiveDialog
      data-testid="campaign-battle-dialog"
      width="form"
      onOpenChange={onOpenChange}
      open={target !== null}
    >
      {target ? (
        <>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody className="flex min-w-0 flex-col gap-3">
            {navigation && !isMobile ? (
              <CampaignBattleStepper navigation={navigation} />
            ) : null}
            <CampaignBattleContentBoundary
              isMobile={isMobile}
              RewardFormat={RewardFormat}
              target={target}
            />
          </ResponsiveDialogBody>
          {navigation && isMobile ? (
            <ResponsiveDialogFooter>
              <CampaignBattleStepper navigation={navigation} />
            </ResponsiveDialogFooter>
          ) : null}
        </>
      ) : null}
    </ResponsiveDialog>
  )
}

/** Previous and Next buttons around the open battle's position in its campaign. A missing step
 *  (the first or last battle) leaves its button disabled, so the other stays where it was. */
function CampaignBattleStepper({
  navigation,
}: {
  navigation: CampaignBattleNavigation
}) {
  const { previousLabel, nextLabel, onPrevious, onNext, position } = navigation
  return (
    <div
      className="flex w-full items-center justify-between gap-2"
      data-testid="campaign-battle-stepper"
    >
      <Button
        disabled={!onPrevious}
        onClick={onPrevious}
        size="sm"
        variant="outline"
      >
        <ChevronLeftIcon aria-hidden />
        {previousLabel}
      </Button>
      {position ? (
        <span className="text-xs text-muted-foreground tabular-nums">
          {position}
        </span>
      ) : null}
      <Button disabled={!onNext} onClick={onNext} size="sm" variant="outline">
        {nextLabel}
        <ChevronRightIcon aria-hidden />
      </Button>
    </div>
  )
}

/** The page's campaign battle dialog, opened through `dialog.show`. It alone re-renders when the
 *  dialog opens or closes. Its copy loads with the page that hosts it, so the first opening does not
 *  wait for it. */
export function CampaignBattleDialogHost({
  dialog,
  RewardFormat,
}: {
  dialog: CampaignBattleDialogStore
  RewardFormat?: CampaignRewardFormatSource
}) {
  const target = useCampaignBattleTarget(dialog)
  return (
    <CampaignBattleDialog
      onClose={dialog.close}
      RewardFormat={RewardFormat}
      target={target}
    />
  )
}

/** Its own boundary: copy still loading suspends the dialog's body, never the page behind it (the
 *  route's boundary would swap the whole page for its loading fill). */
function CampaignBattleContentBoundary(props: {
  target: CampaignBattleTarget
  isMobile: boolean
  RewardFormat: CampaignRewardFormatSource | undefined
}) {
  return (
    <Suspense fallback={<CampaignBattleLoading />}>
      <CampaignBattleContent {...props} />
    </Suspense>
  )
}

function CampaignBattleLoading() {
  const { t } = useTranslation("dailies")
  return (
    <div data-testid="campaign-battle-loading">
      <span className="sr-only">{t("locationDetails.loading")}</span>
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  )
}

/** The battle's summary and enemies, laid out by the shell around it. */
function CampaignBattleContent({
  target,
  isMobile,
  RewardFormat,
}: {
  target: CampaignBattleTarget
  isMobile: boolean
  RewardFormat: CampaignRewardFormatSource | undefined
}) {
  const { t } = useTranslation("dailies")
  const battlesRead = useCatalogDataset("campaign-battles")
  const npcsRead = useCatalogDataset("npcs", toById)
  const battle =
    battlesRead.status === "ready"
      ? battlesRead.data.find((entry) => entry.id === target.battleId)
      : undefined
  const npcs: EnemyNpcs =
    npcsRead.status === "ready"
      ? npcsRead.data
      : npcsRead.status === "error"
        ? "unavailable"
        : "pending"

  return (
    <>
      {battlesRead.status === "loading" ? (
        <CampaignBattleLoading />
      ) : battlesRead.status === "error" ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">
            {t("locationDetails.error")}
          </p>
          <Button onClick={battlesRead.retry} variant="outline">
            {t("locationDetails.retry")}
          </Button>
        </div>
      ) : battle ? (
        <>
          <CampaignBattleSummary battle={battle} />
          <CampaignBattleBoardAndEnemies
            battle={battle}
            isMobile={isMobile}
            npcs={npcs}
            onRetryNpcs={
              npcsRead.status === "error" ? npcsRead.retry : undefined
            }
          />
          {RewardFormat ? (
            <RewardFormat>
              {(format) => (
                <CampaignBattleRewards battle={battle} format={format} />
              )}
            </RewardFormat>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("locationDetails.notFound")}
        </p>
      )}
    </>
  )
}

/** The battle's board (beside the enemies on desktop, above them on a phone) and its enemies with
 *  their level; `onRetryNpcs` is set when the enemy levels failed to load. */
function CampaignBattleBoardAndEnemies({
  battle,
  isMobile,
  npcs,
  onRetryNpcs,
}: {
  battle: CampaignBattleStorageModel
  isMobile: boolean
  npcs: EnemyNpcs
  onRetryNpcs: (() => void) | undefined
}) {
  const { t, i18n } = useTranslation("dailies")
  const number = numberFormat(i18n.language)
  return (
    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
      {battle.boardId ? (
        <div
          className="mx-auto w-full max-w-sm sm:mx-0 sm:w-74 sm:shrink-0"
          data-testid="battle-map"
        >
          <Suspense fallback={<Skeleton className="aspect-296/408 w-full" />}>
            <BattleBoardPicture
              alt={t("locationDetails.boardAlt")}
              boardId={battle.boardId}
              className="w-full"
              enemyLineup={battle.enemyLineup}
              isMobile={isMobile}
              spawnPointsSet={battle.spawnPointsSet}
            />
          </Suspense>
        </div>
      ) : null}
      <div
        className="flex min-w-0 flex-1 flex-col gap-2"
        data-testid="campaign-battle-enemies"
      >
        <h3 className="text-sm font-semibold">
          {t("locationDetails.enemies")}{" "}
          <span className="font-normal text-muted-foreground">
            {t("locationDetails.enemyCount", {
              count: battle.enemiesTotal,
              formatted: number.format(battle.enemiesTotal),
            })}
          </span>
        </h3>
        {onRetryNpcs ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-destructive">
              {t("locationDetails.npcsError")}
            </p>
            <Button onClick={onRetryNpcs} size="sm" variant="outline">
              {t("locationDetails.retry")}
            </Button>
          </div>
        ) : null}
        <EnemyList
          isMobile={isMobile}
          tiles={campaignEnemyTiles(battle.detailedEnemyTypes, npcs)}
        />
      </div>
    </div>
  )
}

/** A summary stat in its visible words, explained in a hint a tap (or hover) opens. */
function SummaryStat({
  icon,
  label,
  hint,
}: {
  icon: string
  label: string
  hint: string
}): ReactNode {
  return (
    <li>
      <HintTrigger
        className="gap-1"
        hint={<HintLines lines={[label, hint]} />}
        label={label}
      >
        <EntityIcon alt="" size="icon" src={icon} />
        {label}
      </HintTrigger>
    </li>
  )
}

/** The battle's energy, unit slots and enemy power, each explained in a hint. */
function CampaignBattleSummary({
  battle,
}: {
  battle: CampaignBattleStorageModel
}) {
  const { t, i18n } = useTranslation("dailies")
  const number = numberFormat(i18n.language)
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"
      data-testid="campaign-battle-summary"
    >
      <SummaryStat
        hint={t("locationDetails.energyHint")}
        icon={energyIcon()}
        label={t("locationDetails.energy", {
          count: battle.energyCost,
          formatted: number.format(battle.energyCost),
        })}
      />
      <SummaryStat
        hint={t("locationDetails.slotsHint")}
        icon={deploySlotsIcon()}
        label={t("locationDetails.slots", {
          count: battle.slots,
          formatted: number.format(battle.slots),
        })}
      />
      {battle.enemyPower > 0 ? (
        <SummaryStat
          hint={t("locationDetails.powerHint")}
          icon={powerIcon()}
          label={t("locationDetails.power", {
            power: number.format(battle.enemyPower),
          })}
        />
      ) : null}
    </ul>
  )
}
