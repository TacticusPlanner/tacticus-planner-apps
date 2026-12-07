import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"
import { Plus } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Spinner } from "@workspace/ui/components/spinner"

import {
  describeRankTargetKey,
  goalQueries,
  compareGoalTypes,
  goalRankTargetKey,
  goalTypeGroupKey,
  typeGroupHasMows,
} from "@/entities/goal"
import type { GoalDetail, GoalGroupValue } from "@/entities/goal"
import {
  projectLastMembership,
  projectMembershipConflict,
  projectQueries,
  updateProjectGoals,
} from "@/entities/project"
import type { ProjectSummary } from "@/entities/project"
import { ApiError } from "@/shared/api"
import {
  GroupByControl,
  RankBadge,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import {
  desiredGoalIds,
  EMPTY_MEMBERSHIP_DRAFT,
  isInDesiredSet,
  reconcileDraft,
  toggleGoal,
} from "../model/membership-draft"
import type { MembershipDraft } from "../model/membership-draft"
import type { MembershipConflict } from "../model/membership-conflict"
import { MembershipConflictBanner } from "./membership-conflict-banner"
import { MembershipGoalRow } from "./membership-goal-row"
import { MembershipReview } from "./membership-review"

type SaveInput = {
  desired: string[]
  expected: string[]
  added: number
  removed: number
}

const GROUP_OPTIONS: readonly GoalGroupValue[] = ["none", "unit", "type"]

/**
 * Reviewed add/remove editor for a project's membership (`project-management`: "The detail route
 * assembles membership in bulk"). Lives here rather than in `pages/goals` because `GP-08` needs the same
 * surface from the goal-creation entry point, which could not reach a page-owned component.
 *
 * Goals are listed in the account-wide priority order the server returns (no sort control: the list must
 * never suggest another order) and may be grouped by unit or goal type. The draft is kept apart from the
 * reviewed baseline membership, so search and grouping only change what is visible. One explicit Save
 * replaces the whole membership atomically, sending the baseline as `expectedGoalIds`; membership never
 * changes any goal's priority, status or target, and is never slot-checked (the in-flight slot is per
 * account), so every goal can be ticked. The baseline is the project's `goalIds` plus its archived members
 * (from the archived goals list), because the server compares the whole membership.
 */
export function AddGoalsToProjectSheet({
  open,
  onOpenChange,
  onCreateGoal,
  project,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Starts a brand-new goal scoped to `project`; the caller owns the creation sheet. */
  onCreateGoal: () => void
  project: ProjectSummary
}) {
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const queryClient = useQueryClient()
  const getUnitName = useUnitName()
  const [search, setSearch] = useState("")
  const [group, setGroup] = useState<GoalGroupValue>("none")
  const [draft, setDraft] = useState<MembershipDraft>(EMPTY_MEMBERSHIP_DRAFT)
  // The membership the user reviewed (`null` until the sheet has read it); sent as `expectedGoalIds`.
  const [baseline, setBaseline] = useState<string[] | null>(null)
  const [conflict, setConflict] = useState<MembershipConflict | null>(null)

  // The sheet stays mounted while closed, and `ProjectDetailPage` swaps `project` underneath it when
  // the header switcher changes route — that route has no `key`, so the page never remounts. A draft
  // must outlive neither event, or selections made for one project get submitted against another.
  // Reset during render rather than in an effect (react-hooks/set-state-in-effect), and key it on the
  // open flag as well as the project so a reopened sheet never briefly shows the previous draft.
  // The one exception is "Create new goal": it closes this sheet (never two focus-trapped sheets)
  // but suspends the draft, which survives until this project's sheet is reopened. Even then the
  // baseline is read afresh, since the new goal joined the project.
  const draftKey = `${project.projectId}:${open}`
  const [lastDraftKey, setLastDraftKey] = useState(draftKey)
  const [draftProjectId, setDraftProjectId] = useState(project.projectId)
  const [draftSuspended, setDraftSuspended] = useState(false)
  if (lastDraftKey !== draftKey) {
    setLastDraftKey(draftKey)
    const keepDraft = draftSuspended && draftProjectId === project.projectId
    if (!keepDraft) {
      setSearch("")
      setDraft(EMPTY_MEMBERSHIP_DRAFT)
    }
    setBaseline(null)
    setConflict(null)
    setDraftProjectId(project.projectId)
    if (open || !keepDraft) setDraftSuspended(false)
  }

  const goalsQuery = useQuery({
    ...goalQueries.list(false),
    enabled: isAuthenticated && open,
  })
  const archivedQuery = useQuery({
    ...goalQueries.list(true),
    enabled: isAuthenticated && open,
  })

  const goals: GoalDetail[] = goalsQuery.data?.goals ?? []
  const archivedMembers: GoalDetail[] = (
    archivedQuery.data?.goals ?? []
  ).filter((goal) => goal.projectIds.includes(project.projectId))

  // Read the baseline once per draft, after any refetch triggered by opening has settled, and never again
  // on background refetches: it is what the user reviewed, so a later change surfaces as a stale conflict
  // instead of silently moving under the draft.
  if (
    open &&
    baseline === null &&
    archivedQuery.isSuccess &&
    !archivedQuery.isFetching
  ) {
    const ids = [
      ...project.goalIds,
      ...archivedMembers.map((goal) => goal.goalId),
    ]
    setBaseline(ids)
    setDraft((current) => reconcileDraft(current, ids))
  }

  const baselineIds = baseline ?? []
  const baselineSet = new Set(baselineIds)
  // Archived members are not listed but stay in the baseline, so a save never drops them.
  const goalById = new Map<string, GoalDetail>()
  for (const goal of [...archivedMembers, ...goals]) {
    goalById.set(goal.goalId, goal)
  }
  const desiredIds = desiredGoalIds(baselineIds, draft)

  // "Silver3 (3/6)" — the target a Rank row stands for, so two milestones for one unit read apart.
  const rankTargetLabel = (goal: GoalDetail) => {
    const target = describeRankTargetKey(goalRankTargetKey(goal) ?? "")
    if (!target) return null
    const rankName = t(`ranks.${target.rank}`, {
      ns: "progression",
      defaultValue: target.rank,
    })
    return target.slots > 0 ? `${rankName} (${target.slots}/6)` : rankName
  }
  const goalTypeLabel = (goal: GoalDetail) =>
    t(`goals.create.goalTypes.${goal.goalType}`)
  const goalLabel = (goal: GoalDetail) =>
    getUnitName(goal.entityType, goal.entityId)
  const goalTitle = (goal: GoalDetail) =>
    [
      goalLabel(goal),
      goalTypeLabel(goal),
      goal.goalType === "Rank" ? rankTargetLabel(goal) : null,
    ]
      .filter(Boolean)
      .join(" · ")
  // On a row the Rank target shows as its icon (name on hover); text lists keep `goalTitle`.
  const goalRowTitle = (goal: GoalDetail): ReactNode => {
    const target =
      goal.goalType === "Rank"
        ? describeRankTargetKey(goalRankTargetKey(goal) ?? "")
        : null
    const text = `${goalLabel(goal)} · ${goalTypeLabel(goal)}`
    if (!target) return text
    return (
      <>
        {text} ·{" "}
        <RankBadge
          className="align-text-bottom"
          rank={target.rank}
          showLabel={false}
          tooltip
        />
        {target.slots > 0 ? ` (${target.slots}/6)` : null}
      </>
    )
  }
  const goalName = (goalId: string) => {
    const goal = goalById.get(goalId)
    return goal ? goalTitle(goal) : t("goals.project.assemblyUnknownGoal")
  }

  const query = search.trim().toLowerCase()
  const visibleGoals = goals.filter(
    (goal) =>
      !query ||
      `${goalLabel(goal)} ${goalTypeLabel(goal)}`.toLowerCase().includes(query)
  )
  // Unit groups keep first-appearance order, type groups the fixed goal-type order (Rank first, as
  // on the Goals page, with Machine of War levelling goals under it); each keeps the incoming
  // (global-priority) row order.
  const groupKey = (goal: GoalDetail) =>
    group === "unit"
      ? `${goal.entityType}:${goal.entityId}`
      : group === "type"
        ? goalTypeGroupKey(goal)
        : "all"
  const firstSeen = [...new Set(visibleGoals.map(groupKey))]
  const groupKeys =
    group === "type" ? firstSeen.toSorted(compareGoalTypes) : firstSeen
  const groups = groupKeys.map((key) => {
    const rows = visibleGoals.filter((goal) => groupKey(goal) === key)
    const [first] = rows
    return {
      key,
      rows,
      heading:
        first === undefined
          ? null
          : group === "unit"
            ? goalLabel(first)
            : group === "type"
              ? typeGroupHasMows(key, rows)
                ? t("goals.filters.groupRankAndMows")
                : t(`goals.create.goalTypes.${goalTypeGroupKey(first)}`)
              : null,
    }
  })

  // A membership save changes the project's `goalIds` and the goals' `projectIds`.
  const refreshMembers = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: projectQueries.list().queryKey,
      }),
      queryClient.invalidateQueries({ queryKey: goalQueries.lists() }),
    ])

  const save = useMutation({
    mutationFn: (input: SaveInput) =>
      updateProjectGoals(project.projectId, {
        goals: input.desired.map((goalId) => ({ goalId })),
        expectedGoalIds: input.expected,
      }),
    onSuccess: async (_response, input) => {
      await refreshMembers()
      toast.success(
        t("goals.toasts.projectMembershipSaved", {
          project: project.name,
          added: input.added,
          removed: input.removed,
        })
      )
      setDraft(EMPTY_MEMBERSHIP_DRAFT)
      setSearch("")
      setConflict(null)
      onOpenChange(false)
    },
    onError: (error) => {
      const stale = projectMembershipConflict(error)
      const lastMembership = projectLastMembership(error)
      if (stale) {
        setConflict({
          kind: "stale",
          message: stale.message,
          currentGoalIds: stale.current.goalIds,
        })
        // Names of goals added elsewhere resolve from the refreshed goal list.
        void queryClient.invalidateQueries({ queryKey: goalQueries.lists() })
      } else if (lastMembership) {
        setConflict({
          kind: "lastMembership",
          message: lastMembership.message,
          goalIds: lastMembership.blockedGoalIds,
        })
      } else {
        toast.error(
          error instanceof ApiError
            ? error.message
            : t("goals.toasts.actionError")
        )
      }
    },
  })

  // Adopts the membership the server reported as current, keeping the draft's intent, so the user can
  // review the combined result and save again.
  const refreshMembership = () => {
    if (conflict?.kind !== "stale") return
    const ids = conflict.currentGoalIds
    setBaseline(ids)
    setDraft((current) => reconcileDraft(current, ids))
    setConflict(null)
    void refreshMembers()
  }

  const conflictGoalIds = new Set(
    conflict && conflict.kind !== "stale" ? conflict.goalIds : []
  )
  const pendingCount = draft.adds.length + draft.removes.length

  const renderRow = (goal: GoalDetail) => {
    const isMember = baselineSet.has(goal.goalId)
    const inDesiredSet = isInDesiredSet(baselineSet, draft, goal.goalId)
    const marked =
      conflict?.kind !== "stale" && conflictGoalIds.has(goal.goalId)
    return (
      <MembershipGoalRow
        checked={inDesiredSet}
        conflictMessage={
          marked ? t("goals.project.assemblyLastMembership") : null
        }
        disabled={baseline === null}
        globalPriority={goal.globalPriority}
        goalId={goal.goalId}
        isMember={isMember}
        key={goal.goalId}
        onToggle={() => {
          setDraft((current) => toggleGoal(current, goal.goalId, isMember))
          setConflict((current) => (current?.kind === "stale" ? current : null))
        }}
        pending={
          draft.adds.includes(goal.goalId)
            ? "add"
            : draft.removes.includes(goal.goalId)
              ? "remove"
              : null
        }
        title={goalRowTitle(goal)}
      />
    )
  }

  return (
    <ResponsiveDialog
      data-testid="add-goals-to-project-sheet"
      open={open}
      onOpenChange={onOpenChange}
      width="form"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("goals.project.addGoalsTitle")}
        </ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("goals.project.addGoalsDescription", { project: project.name })}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>

      <ResponsiveDialogBody className="gap-3">
        <Button
          data-testid="add-goals-create-new"
          onClick={() => {
            setDraftSuspended(true)
            onOpenChange(false)
            onCreateGoal()
          }}
          variant="outline"
        >
          <Plus />
          {t("goals.project.createNewGoal")}
        </Button>
        <Input
          aria-label={t("goals.project.addGoalsSearch")}
          data-testid="add-goals-search"
          placeholder={t("goals.project.addGoalsSearch")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <GroupByControl
          onValueChange={setGroup}
          options={GROUP_OPTIONS.map((option) => ({
            value: option,
            testId: `add-goals-group-${option}`,
            label:
              option === "none"
                ? t("goals.filters.groupNone")
                : option === "unit"
                  ? t("goals.filters.groupByUnit")
                  : t("goals.filters.groupByType"),
          }))}
          value={group}
        />

        {conflict ? (
          <MembershipConflictBanner
            baselineIds={baselineIds}
            conflict={conflict}
            goalName={goalName}
            onRefresh={refreshMembership}
          />
        ) : null}

        {baseline === null ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : groups.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("goals.project.addGoalsEmpty")}
          </p>
        ) : (
          <div className="grid gap-3">
            {groups.map((entry) => (
              <section
                className="grid gap-1"
                data-testid={`add-goals-group-section-${entry.key}`}
                key={entry.key}
              >
                {entry.heading ? (
                  <h3 className="px-1 text-xs font-medium text-muted-foreground">
                    {entry.heading}
                  </h3>
                ) : null}
                <ul className="grid gap-1">{entry.rows.map(renderRow)}</ul>
              </section>
            ))}
          </div>
        )}
      </ResponsiveDialogBody>

      {/* The pending changes stay in view under the list while it scrolls. */}
      <div className="shrink-0 border-t px-6 pt-3 pb-1">
        <MembershipReview draft={draft} goalName={goalName} />
      </div>
      <ResponsiveDialogFooter>
        <Button onClick={() => onOpenChange(false)} variant="outline">
          {t("goals.project.cancel")}
        </Button>
        <Button
          data-testid="add-goals-save"
          disabled={
            baseline === null ||
            pendingCount === 0 ||
            save.isPending ||
            conflict?.kind === "stale"
          }
          onClick={() =>
            baseline &&
            save.mutate({
              desired: desiredIds,
              expected: baseline,
              added: draft.adds.length,
              removed: draft.removes.length,
            })
          }
        >
          {save.isPending ? <Spinner /> : null}
          {t("goals.project.assemblySave", { count: pendingCount })}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}
