import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { ProjectSelect } from "@/entities/project"
import {
  RaidsFiltersTrigger,
  TodayQuickFilterChips,
} from "@/features/daily-raids"
import type { TodayQuickFilters } from "@/features/daily-raids"
import { PageToolbar } from "@/shared/ui"

import type { DailiesOutletContext } from "./dailies-layout"

/** The raid list's own controls, shown only while the page has a raid list. */
export type DailiesEventRaidControls = {
  quickFilters: TodayQuickFilters
  /** Chips that change nothing on this page. */
  hiddenQuickFilters?: readonly TodayQuickFilters["value"][number][]
  /** Chips of this page's own, after Today's quick filters (HSE's "Ignore goals"). */
  extraChips?: ReactNode
}

/**
 * The page toolbar of the HSE and HRE pages (ui-style-guide rule 2). Find: the event picker, then,
 * while the event has a raid list, the Dailies-wide project selector (shared with Raids, so a
 * project picked on one page holds on the others) and Filters; Today's quick filter chips on the
 * row below. View: the page's view controls (HSE's Sort), behind one "View" button on mobile.
 */
export function DailiesEventToolbar({
  context,
  testIdPrefix,
  picker,
  link,
  raids,
  view,
}: {
  context: DailiesOutletContext
  /** `hse` or `hre`: the ids are `<prefix>-toolbar`, `-project-select`, `-raids-filters`. */
  testIdPrefix: string
  picker: ReactNode
  /** A link to another page about the event, at the end of the row. */
  link?: ReactNode
  raids: DailiesEventRaidControls | null
  view?: ReactNode
}) {
  const { t } = useTranslation("dailies")

  return (
    <PageToolbar
      chips={
        raids ? (
          <TodayQuickFilterChips
            extra={raids.extraChips}
            hidden={raids.hiddenQuickFilters}
            account={raids.quickFilters.account}
            onChange={raids.quickFilters.onChange}
            value={raids.quickFilters.value}
          />
        ) : undefined
      }
      find={
        <>
          {picker}
          {raids ? (
            <>
              {/* Labelled on mobile too: no icon-only toolbar control (ui-style-guide). */}
              <ProjectSelect
                allowAll
                onProjectIdChange={context.setProjectId}
                placeholder={t("project.placeholder")}
                projectId={context.projectId}
                projects={context.projects}
                testId={`${testIdPrefix}-project-select`}
              />
              <RaidsFiltersTrigger testId={`${testIdPrefix}-raids-filters`} />
            </>
          ) : null}
          {link}
        </>
      }
      testId={`${testIdPrefix}-toolbar`}
      view={view}
      viewTestId={`${testIdPrefix}-toolbar-view`}
    />
  )
}
