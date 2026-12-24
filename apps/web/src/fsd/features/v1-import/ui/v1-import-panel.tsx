import { useState } from "react"
import type { SubmitEvent, ReactNode } from "react"
import type { TFunction } from "i18next"
import { useTranslation } from "react-i18next"
import { Lock } from "lucide-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Spinner } from "@workspace/ui/components/spinner"

import { accountQueries, importV1Profile } from "@/entities/account"
import type { ImportV1ProfileResult } from "@/entities/account"
import { ApiError, apiErrorText } from "@/shared/api"
import { goalQueries } from "@/entities/goal"
import { projectQueries } from "@/entities/project"
import {
  campaignEventProgressQueries,
  onslaughtProgressQueries,
} from "@/entities/player-data-override"

import { legendaryEventPlanQueries } from "@/entities/legendary-event"
import { planningSettingsQueries } from "@/entities/planning-setting"
import { rosterSnapshotQueries } from "@/entities/roster-snapshot"
import { teamQueries } from "@/entities/team"

import { materialSteps } from "../model/outcome-buckets"
import { V1_IMPORT_PARTS } from "../model/parts"
import type { V1ImportPartKey } from "../model/parts"
import { savePendingMaterialSteps } from "../model/pending-material-steps"
import { ImportResult } from "./import-v1-result"
import { ImportSummaryCard } from "./import-summary-card"
import { hasNode } from "@/shared/lib"

export type V1ImportSelection = Record<V1ImportPartKey, boolean>

// Keeps the autofill highlight Chrome paints on a field it filled to the page's own colours,
// since a solid blue password box after an import reads as a broken input.
const NO_AUTOFILL_TINT =
  "autofill:shadow-[inset_0_0_0_1000px_var(--background)] autofill:[-webkit-text-fill-color:var(--foreground)]"

/**
 * The whole V1-import experience — credentials, part selection, submit, and the bucketed outcome
 * report — with no chrome of its own. Two hosts wrap this differently: `pages/v1-import` (opened
 * from the account menu, everything unchecked by default) and `app/setup-v1-import.tsx` (part of
 * initial account provisioning, everything checked by default). Only `defaultSelection`,
 * `onSuccess`, `refreshCurrentUserOnSuccess` and `setup` vary between them; the import mechanics
 * themselves are identical.
 */
export function V1ImportPanel({
  defaultSelection,
  lockedParts,
  onSuccess,
  refreshCurrentUserOnSuccess = true,
  actions,
  setup = false,
}: {
  defaultSelection: V1ImportSelection
  /** Parts the user cannot uncheck — the setup flow locks `personalTacticusApiKey`, since the whole
   * point of that flow is to obtain a key; nothing else locks any part. */
  lockedParts?: ReadonlyArray<keyof V1ImportSelection>
  onSuccess?: (result: ImportV1ProfileResult) => void
  /**
   * Whether a successful import refetches the shared current-user query immediately (one read). Defaults to
   * true — the account-menu page wants its masked key/user id to update right away. The setup flow
   * passes false: `AccountSetupRoute`'s reverse guard also reads that same query and navigates away
   * the instant it reports the account provisioned, which would preempt `SetupV1Import`'s own
   * "Continue" gating (meant to let the user read this report first) the moment the personal key
   * import alone succeeds — before the user ever sees the report or clicks anything.
   */
  refreshCurrentUserOnSuccess?: boolean
  /** Extra buttons rendered in the same row as the submit control (e.g. `SetupV1Import`'s "Use an
   * API key instead" / "Continue"), so a host's own actions don't end up on a visually disconnected
   * row below this form. */
  actions?: ReactNode
  /**
   * The account-setup layout: the part list folds behind "Choose what to import", and a finished
   * import folds the form into one "Imported from V1 as … · Run again" line, with the summary and
   * `actions` (Continue) above the full report — the user's next move there is Continue, not a rerun.
   */
  setup?: boolean
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [selection, setSelection] =
    useState<V1ImportSelection>(defaultSelection)
  const [result, setResult] = useState<ImportV1ProfileResult | null>(null)
  // The username the shown result was imported as; "Run again" reopens the form in setup.
  const [importedAs, setImportedAs] = useState<string | null>(null)
  const [rerunning, setRerunning] = useState(false)
  // The mutation stays pending until `onSuccess` settles, so `isSuccess` means the refreshes are done.
  const importProfile = useMutation({
    mutationFn: importV1Profile,
    onSuccess: async (imported) => {
      setResult(imported)
      setImportedAs(username.trim())
      setRerunning(false)
      // Kept past this report so the Goals page can still offer them (pending-material-steps.ts).
      savePendingMaterialSteps(materialSteps(imported.outcomes))
      await refreshAfterImport()
      setPassword("")
      onSuccess?.(imported)
    },
  })
  const submitting = importProfile.isPending
  const { passwordError, formError } = importErrors(importProfile.error, t)
  const collapsed = setup && result !== null && !rerunning

  // Single source of truth for "can this be submitted" — drives both the submit control's disabled
  // state and the handler's guard, so the two can no longer drift the way they did before (the
  // password condition used to live only in the handler, leaving the control enabled right after a
  // successful run cleared the password — see design.md).
  const canSubmit =
    username.trim().length > 0 &&
    password.length > 0 &&
    Object.values(selection).some(Boolean) &&
    !submitting

  async function refreshAfterImport() {
    if (refreshCurrentUserOnSuccess) {
      await queryClient.invalidateQueries({ queryKey: accountQueries.all() })
    }
    if (selection.planningSettings) {
      await queryClient.invalidateQueries({
        queryKey: planningSettingsQueries.current().queryKey,
      })
    }
    if (selection.onslaughtProgress) {
      await queryClient.invalidateQueries({
        queryKey: onslaughtProgressQueries.all(),
      })
    }
    if (selection.campaignEventProgress) {
      await queryClient.invalidateQueries({
        queryKey: campaignEventProgressQueries.all(),
      })
    }
    if (selection.rosterSnapshots) {
      await queryClient.invalidateQueries({
        queryKey: rosterSnapshotQueries.list().queryKey,
      })
    }
    if (selection.legendaryEventPlans) {
      await queryClient.invalidateQueries({
        queryKey: legendaryEventPlanQueries.all(),
      })
    }
    if (selection.teams) {
      await queryClient.invalidateQueries({ queryKey: teamQueries.all() })
    }
    // Unconditional: the import creates goals itself now (rewrite-v1-goal-import removed the
    // client-side creation path), so this no longer depends on this panel's own knowledge of
    // whether the goals part was selected or produced anything.
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: goalQueries.all() }),
      queryClient.invalidateQueries({ queryKey: projectQueries.all() }),
    ])
  }

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    // Defensive only: the submit control is disabled whenever this doesn't hold, so a real click
    // can't reach here with `canSubmit` false.
    if (!canSubmit) return
    setResult(null)
    importProfile.mutate({
      username: username.trim(),
      password,
      // Always on — matches the manual create-goal flow's own default (rewrite-v1-goal-import),
      // and offering it as an option users could quietly clear only left goals blocked on missing
      // prerequisites they didn't realize they'd opted out of.
      import: { ...selection, automaticPrerequisites: true },
    })
  }

  const summary = result ? <ImportSummaryCard result={result} /> : null

  const partRows = () =>
    V1_IMPORT_PARTS.map((part) => {
      const { key } = part
      const locked = lockedParts?.includes(key) ?? false
      return (
        <label className="flex items-start gap-3 text-sm" key={key}>
          <Checkbox
            className="mt-0.5"
            data-testid={`v1-import-${key}`}
            checked={selection[key]}
            disabled={locked}
            onCheckedChange={(checked) =>
              setSelection((current) => ({
                ...current,
                [key]: checked === true,
              }))
            }
          />
          <span className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1.5">
              {t(part.label)}
              {locked ? (
                <Lock aria-hidden className="size-icon text-muted-foreground" />
              ) : null}
            </span>
            {locked ? (
              <span
                className="text-xs text-muted-foreground"
                data-testid={`v1-import-${key}-locked`}
              >
                {t("goals.v1Import.lockedPart")}
              </span>
            ) : null}
            {"description" in part ? (
              <span
                className="text-xs text-muted-foreground"
                data-testid={`v1-import-${key}-description`}
              >
                {t(part.description)}
              </span>
            ) : null}
          </span>
        </label>
      )
    })

  if (collapsed) {
    return (
      <div className="flex flex-col gap-4" data-testid="v1-import-panel">
        <p
          className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"
          data-testid="v1-import-imported-as"
        >
          {t("goals.v1Import.importedAs", { username: importedAs })}
          <span aria-hidden>·</span>
          <Button
            className="h-auto p-0"
            data-testid="v1-import-run-again"
            onClick={() => setRerunning(true)}
            type="button"
            variant="link"
          >
            {t("goals.v1Import.runAgain")}
          </Button>
        </p>
        {summary}
        {hasNode(actions) ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
        <ImportResult result={result} />
      </div>
    )
  }

  return (
    <form
      className="flex flex-col gap-4"
      data-testid="v1-import-panel"
      onSubmit={handleSubmit}
    >
      {formError ? (
        <Alert data-testid="v1-import-error" role="alert" variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}
      <fieldset className="flex flex-col gap-4" disabled={submitting}>
        <Field>
          <FieldLabel htmlFor="v1-import-username">
            {t("goals.v1Import.username")}
          </FieldLabel>
          <FieldContent>
            <Input
              id="v1-import-username"
              className={NO_AUTOFILL_TINT}
              data-testid="v1-import-username"
              autoComplete="username"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </FieldContent>
        </Field>
        <Field data-invalid={passwordError ? true : undefined}>
          <FieldLabel htmlFor="v1-import-password">
            {t("goals.v1Import.password")}
          </FieldLabel>
          <FieldContent>
            <Input
              id="v1-import-password"
              aria-describedby={
                passwordError ? "v1-import-password-error" : undefined
              }
              aria-invalid={passwordError ? true : undefined}
              className={NO_AUTOFILL_TINT}
              data-testid="v1-import-password"
              autoComplete="current-password"
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {passwordError ? (
              <FieldError
                data-testid="v1-import-password-error"
                id="v1-import-password-error"
                role="alert"
              >
                {passwordError}
              </FieldError>
            ) : null}
          </FieldContent>
        </Field>
        {setup ? (
          <details
            className="rounded-xl border p-4"
            data-testid="v1-import-parts-toggle"
          >
            <summary className="cursor-pointer text-sm font-medium">
              {t("goals.v1Import.selectParts")}
            </summary>
            <div className="mt-3 grid gap-3">{partRows()}</div>
          </details>
        ) : (
          <fieldset className="grid gap-3 rounded-xl border p-4">
            <legend className="px-1 text-sm font-medium">
              {t("goals.v1Import.selectParts")}
            </legend>
            {partRows()}
          </fieldset>
        )}
      </fieldset>
      {summary}
      {result ? <ImportResult result={result} /> : null}
      {importProfile.isSuccess && !setup ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="v1-import-rerun-hint"
        >
          {t("goals.v1Import.rerunRequiresPassword")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          data-testid="v1-import-submit"
          disabled={!canSubmit}
          type="submit"
        >
          {submitting ? (
            <Spinner aria-label={t("goals.v1Import.submitting")} />
          ) : null}
          {t("goals.v1Import.submit")}
        </Button>
        {submitting ? (
          <span
            className="text-sm text-muted-foreground"
            data-testid="v1-import-submitting-notice"
          >
            {t("goals.v1Import.submittingNotice")}
          </span>
        ) : (
          actions
        )}
      </div>
    </form>
  )
}

/**
 * Splits a failed import's error by where it belongs: wrong credentials on the password field (the
 * API keys that message to `password`), anything else in an alert above the form.
 */
function importErrors(
  error: Error | null,
  t: TFunction
): { passwordError: string | null; formError: string | null } {
  if (!error) return { passwordError: null, formError: null }
  if (!(error instanceof ApiError)) {
    return { passwordError: null, formError: t("goals.v1Import.error") }
  }
  const passwordMessage = Object.entries(error.errors ?? {}).find(([field]) =>
    field.toLowerCase().endsWith("password")
  )?.[1][0]
  return passwordMessage
    ? { passwordError: passwordMessage, formError: null }
    : {
        passwordError: null,
        formError: apiErrorText(error, t("goals.v1Import.error")),
      }
}
