# goals-navigation Specification

## Purpose

Defines the Goals section's shared header/toolbar behavior — where Planning Settings lives, the shared status filter control, and how the project selector is presented — so Goals, Projects, and Insights read as one consistent surface instead of three independently-built header layouts.

## Requirements

### Requirement: Planning Settings appears on Goals, not on Projects or Insights

The Plan section SHALL render its Planning Settings entry point on the Goals subpage. Projects and Insights SHALL NOT render a Planning Settings entry point of their own. The Schedule and Raids entry points are defined by `planning-settings-access`; every entry point opens the same dialog over the same persisted setting.

#### Scenario: Planning Settings visible on Overview

- **WHEN** the user opens Goals
- **THEN** a Planning Settings control is visible and opens the planning settings dialog

#### Scenario: Planning Settings absent from Projects and Insights

- **WHEN** the user opens Projects or Insights
- **THEN** no Planning Settings control is rendered on that page

### Requirement: Shared status filter control

Goals SHALL present the status filter — All statuses, Unfulfilled, Reached, Blocked, Active, Paused, Done — as a single select control defaulting to All statuses, whether or not a project scope is selected. The control SHALL carry the accessible name "Goal status filter". "All statuses" SHALL list every Active and Paused goal in scope regardless of attainment, and is labelled so it is not confused with the project scope's "All goals". There SHALL be no "Archived" option. A Completed goal (one marked done, see `goal-status-actions`) SHALL be listed under Done only, most recently changed first: no other status lists it, and no other status count and no project count includes it. Done goals hold no priority and no estimate, so while Done is selected the toolbar SHALL offer neither Sort nor Season fit; both keep their stored choice for the other statuses. Picking Done SHALL end the mobile reorder mode. Each option except Blocked SHALL show its count of matching goals within the current project scope. The Reached option lists Reached goals in the same list presentation as every other option; Reached goals SHALL NOT be omitted from any option they otherwise match (see `goal-list-layout` for how a Reached row renders).

#### Scenario: Status filter defaults to All statuses

- **WHEN** the user opens Goals, with or without a project scope
- **THEN** the status filter shows "All statuses" as the selected value and the goal list shows every Active and Paused goal in that scope, reached or not

#### Scenario: Selecting a status filters the goal list

- **WHEN** the user selects "Reached" from the status filter
- **THEN** the goal list updates to show only Reached goals, and the control retains the selected value

#### Scenario: No Archived option

- **WHEN** the user opens the status filter
- **THEN** the options are All statuses, Unfulfilled, Reached, Blocked, Active, Paused and Done, and no "Archived" option is offered

#### Scenario: All statuses shows reached and unreached goals together

- **GIVEN** an Active unfulfilled goal, a Paused goal, and a reached goal
- **WHEN** the user selects "All statuses" from the status filter
- **THEN** all three goals are listed, the option shows a count of 3, and the URL carries `status=all`

#### Scenario: Counts follow the scope

- **GIVEN** project B is selected and has 5 unfulfilled goals out of the account's 16
- **WHEN** the status filter's options render
- **THEN** Unfulfilled shows 5, not 16

#### Scenario: A goal marked done is listed under Done only

- **GIVEN** one unreached Active goal and one goal with status `Completed`
- **WHEN** the user opens Goals
- **THEN** only the Active goal is listed, All statuses shows a count of 1, Reached a count of 0 and Done a count of 1

#### Scenario: Done has no Sort or Season fit

- **GIVEN** Sort is Finish date and a goal with status `Completed`
- **WHEN** the user selects Done, then All statuses
- **THEN** Sort and Season fit are absent under Done, and back under All statuses with Finish date still chosen

#### Scenario: Every goal is done

- **GIVEN** every non-archived goal has status `Completed`
- **WHEN** the user opens Goals
- **THEN** the page's empty state says "All goals done", not "No goals yet", and offers **Show done goals**, which selects Done and resets the Type filter in one URL change, so the list it opens is never empty

#### Scenario: Every goal of the scoped project is done

- **GIVEN** the page is scoped to a project whose goals all have status `Completed`
- **WHEN** Goals renders
- **THEN** its empty state says "All goals in this project are done", not that the project has no goals yet, and offers Show done goals

### Requirement: Reached-goal indicator on the status filter

When there is at least one goal in the Reached status and the status filter's current selection is not "Reached", the status filter's trigger SHALL show a visual indicator that Reached goals exist. The indicator SHALL NOT be shown while "Reached" is the current selection, or when there are no goals in the Reached status.

#### Scenario: Indicator appears when Reached goals exist and are not being viewed

- **GIVEN** at least one goal has reached status and the status filter is currently set to "Unfulfilled"
- **WHEN** the page renders
- **THEN** the status filter's trigger shows the reached-goal indicator

#### Scenario: Indicator hidden while viewing Reached

- **GIVEN** at least one goal has reached status
- **WHEN** the status filter is set to "Reached"
- **THEN** the status filter's trigger does not show the indicator

#### Scenario: Indicator hidden when there are no reached goals

- **GIVEN** no goals currently have reached status
- **WHEN** the page renders with the status filter set to any value other than "Reached"
- **THEN** the status filter's trigger does not show the indicator

### Requirement: Goals controls compress on mobile

Below the 768px mobile breakpoint, Goals SHALL render the page toolbar (`app-page-layout`). The toolbar's Find slot SHALL hold the project select, the status filter (with its reached-indicator), the Type filter, the Reorder toggle (always present; disabled while goals load or when reordering is unavailable, including while Sort is not Priority) and the Select goals button (`goal-bulk-actions`); the Type filter SHALL show the chosen type ("All goal types" by default) like on desktop, never as an icon-only trigger, and Reorder and Select goals SHALL show their icon and a text label. The View button SHALL sit at the top right of the toolbar and open a sheet holding Layout, Group by, Sort, Season fit and Collapse all, stacked and full width. Planning Settings SHALL be the page header's Settings icon button. Create Goal SHALL NOT render in the toolbar on mobile; the bottom navigation's Create goal button is the mobile entry point (`goal-creation-entry-points`). Because every control is present from the first render, the toolbar SHALL NOT shift when goals finish loading. The bulk actions themselves SHALL NOT render in the toolbar; they live in the select bar. When the Find controls do not fit one line (for example at 360px), they SHALL wrap onto a further line rather than clip, scroll horizontally, or hide a control.

#### Scenario: Mobile Goals order

- **WHEN** Goals is viewed below the 768px breakpoint
- **THEN** the toolbar holds the project select, status filter, Type filter, Reorder and Select goals, with the View button at its top right

#### Scenario: Mobile Reorder and Select goals carry text

- **WHEN** Goals is viewed below the 768px breakpoint
- **THEN** Reorder and Select goals show an icon and a text label, the Type filter shows the chosen type as text, and the header's Settings button is an icon button named "Settings"

#### Scenario: Mobile View sheet

- **WHEN** the user taps View below the 768px breakpoint
- **THEN** a sheet titled "View options" opens with Layout, Group by, Sort, Season fit and Collapse all, and Done closes it

#### Scenario: The mobile Reorder toggle is in the toolbar

- **GIVEN** at least two Active or Paused goals are visible and the status filter allows reordering
- **WHEN** Goals is viewed below the 768px breakpoint
- **THEN** a Reorder toggle appears enabled in the toolbar, and it stays in place but disabled when reordering is unavailable

#### Scenario: The mobile toolbar does not shift while goals load

- **WHEN** Goals is viewed below the 768px breakpoint and the goal list is still loading
- **THEN** Reorder and Select goals render disabled in their final positions, and the View button does not move when the list arrives

#### Scenario: A crowded mobile toolbar wraps

- **WHEN** Goals is viewed at 360px with every control present
- **THEN** the Find controls wrap onto a further line and none is clipped, hidden, or reachable only by horizontal scrolling

### Requirement: The Goals page is the single goals list and plan

The Plan section SHALL have one goals page, **Goals** at `/plan/goals`, replacing both the former All Goals page and the former Global Plan page. Goals SHALL list goals in canonical global priority order by default and SHALL offer only the Sort options in "Goals sorts by priority, finish date, raid duration or progress". Wherever another requirement in the specs says "Overview", "Goals Overview", "All Goals", or "Global Plan" for this page, it means Goals. The Plan section's child pages are Goals, Projects, Insights, Schedule, and Event shop, in that order.

#### Scenario: Plan tabs

- **WHEN** the Plan section's child-page picker renders
- **THEN** it lists Goals, Projects, Insights, Schedule, and Event shop, and no Global Plan or All Goals entry

#### Scenario: Sort offers two orders

- **WHEN** the user opens Goals for the first time on a device
- **THEN** the controls offer status, Type, project-membership filters, Group by and a Sort reading Priority, with Finish date, Quickest to finish and Closest to done as its other options

### Requirement: Goals project filter is independent of the project selection

The Goals page's project scope SHALL NOT read from or write to the project selection that project-aware Dailies and Insights views share. Changing it SHALL NOT change which project any calculating view operates on.

#### Scenario: Goals filtering leaves Dailies untouched

- **GIVEN** a project is selected in Dailies
- **WHEN** the user scopes Goals to a different project
- **THEN** Dailies continues to operate on its own previously selected project

#### Scenario: Goals filtering leaves Insights untouched

- **GIVEN** Insights has project A selected
- **WHEN** the user scopes Goals to project B
- **THEN** Insights still has project A selected

### Requirement: Project selectors mark the Default project consistently

Every Goals or Dailies subpage that includes a project selector SHALL use the shared project-selector component and SHALL mark the Default project consistently. Project color and the Default marker SHALL be presented consistently everywhere the selector appears. A selector that filters an otherwise all-goals view SHALL offer an "All goals" choice as its cleared state.

#### Scenario: Insights uses the shared project selector

- **WHEN** the user opens Insights
- **THEN** its project selector uses the shared presentation, including project color and the Default marker, and offers "All goals"

#### Scenario: Goal lifecycle status is not confused with project markers

- **WHEN** a goal with lifecycle status `Active` is shown near a project selector
- **THEN** the goal status remains labeled "Active" and no project is labeled Active or Current plan

### Requirement: Goals project scope is URL state

The Goals page's project filter ("project scope") SHALL be the `project` query parameter of `/plan/goals`: `/plan/goals?project={id}` shows only goals that are members of that project, and `/plan/goals` with no parameter shows all goals. Selecting a scope on the page SHALL update the parameter by replacing the current history entry, so Back leaves the Goals page rather than stepping through scopes. The scope SHALL survive a reload and be shareable as a link. When the parameter names a project that is unknown, archived, or not the user's, the page SHALL show all goals with the "All goals" chip selected and drop the parameter from the URL (replace). While the project list is loading, the parameter SHALL be preserved in the URL and the list SHALL show its loading state (see `goal-list-layout`: "The list stays in its loading state until row membership is known"); once the scope is valid, the list SHALL keep that loading state until the project's member list has loaded, and SHALL NOT show the "filters match nothing" line meanwhile. If the project list fails to load, the parameter SHALL be preserved in the URL and the list SHALL show all goals.

#### Scenario: Deep link opens scoped

- **WHEN** the user opens `/plan/goals?project={id}` for one of their non-archived projects
- **THEN** the goal list contains only that project's members and that project's chip is the selected one

#### Scenario: Selecting a chip updates the URL without a history entry

- **GIVEN** the user is on `/plan/goals` having arrived from `/home`
- **WHEN** they select project B and then press Back
- **THEN** the URL was `/plan/goals?project={B}` while selected, and Back returns to `/home`, not to unscoped Goals

#### Scenario: Reload keeps the scope

- **GIVEN** the user is on `/plan/goals?project={id}`
- **WHEN** they reload the page
- **THEN** the same project remains selected and filtered

#### Scenario: Unknown or archived project falls back to all goals

- **WHEN** the user opens `/plan/goals?project={id}` where the id is archived or not one of their projects
- **THEN** all goals are listed, "All goals" is selected, and the URL is replaced with `/plan/goals`

#### Scenario: Project list failed to load

- **GIVEN** the project list fails to load
- **WHEN** the user opens `/plan/goals?project={id}`
- **THEN** all goals are listed, the URL keeps `?project={id}`, and no project-list error is shown by the project select

#### Scenario: Deep link while projects load

- **GIVEN** the goal list has loaded but the project list has not
- **WHEN** the user opens `/plan/goals?project={id}`
- **THEN** the list shows its loading skeleton rather than all goals, and the URL keeps `?project={id}`

### Requirement: Goals project scope select

Goals SHALL render its project scope as the shared project select (see "Consistent project selector"), first in the page toolbar's Find slot at every width: "All goals" first, then the Default project, then the other non-archived projects in the order the Projects dashboard uses. Archived projects SHALL NOT appear. Each project option SHALL show the project's color, name and its count of non-archived member goals; "All goals" SHALL show the count of all non-archived goals. The trigger SHALL show the selected scope's text at every width, never icon-only. The select SHALL NOT offer New project, an All projects link, or any lifecycle action. While projects load or if they fail to load, it SHALL offer only "All goals" and show no error message, since the goal list does not depend on it.

#### Scenario: Options list every non-archived project with counts

- **GIVEN** the player has the Default project "My Goals" with 16 goals, "Neuro" with 5, and an archived project
- **WHEN** the user opens the Goals project select at either breakpoint
- **THEN** it lists All goals 16, My Goals 16, Neuro 5 in that order and the archived project is absent

#### Scenario: Selecting a project filters in place

- **WHEN** the user selects a project in the select
- **THEN** the goal list narrows to that project's members without leaving `/plan/goals`, and selecting "All goals" restores the full list

#### Scenario: Failure

- **WHEN** the project list fails to load
- **THEN** the select offers only "All goals" and no error message appears

### Requirement: Switching project scope preserves list controls

The status filter, Type filter, and Group selections SHALL persist unchanged when the user switches project scope, so a chosen way of reading goals carries across projects. The Group selection SHALL be persisted per browser under one key regardless of scope, defaulting to no grouping; the status filter SHALL default to All statuses and the Type filter to all types on a fresh load, whatever the scope.

#### Scenario: Group selection carries across scopes

- **GIVEN** the user has Group set to goal type while viewing "All goals"
- **WHEN** they select project B
- **THEN** project B's goals render grouped by goal type

#### Scenario: Status carries across scopes

- **GIVEN** the status filter is set to Reached
- **WHEN** the user switches from project A to project B
- **THEN** the status filter still reads Reached and lists project B's reached goals

#### Scenario: Fresh load defaults do not depend on scope

- **WHEN** the user opens `/plan/goals?project={id}` in a browser that has no persisted Group selection
- **THEN** the status filter reads All statuses, the Type filter all types, and the list is ungrouped

### Requirement: Scoped Goals adjusts contextual actions and copy

While a project scope is selected, Goals' contextual Create goal action SHALL launch creation with that project preselected (see `goal-creation-entry-points`), and an empty scoped list caused by the project having no non-archived goals SHALL state that this project has no goals yet and point at Manage goals on the Projects page and Create goal as the ways to fill it, rather than the generic "no goals match" copy. A scoped list that is empty only because of the status or Type filter SHALL keep the generic filtered-empty copy. With "All goals" selected, none of this applies.

#### Scenario: Scoped Create goal preselects the project

- **GIVEN** project B is the selected scope
- **WHEN** the user activates Goals' Create goal action
- **THEN** the goal-creation sheet opens with project B preselected as the membership

#### Scenario: An empty project explains itself

- **GIVEN** project B has no non-archived goals
- **WHEN** the user selects project B's chip
- **THEN** the list area states that this project has no goals yet and names Manage goals (Projects page) and Create goal as the ways to fill it

#### Scenario: A filter-empty scoped list keeps the generic copy

- **GIVEN** project B has goals but none are Reached
- **WHEN** the user selects project B with the status filter set to Reached
- **THEN** the generic filtered-empty copy renders, not the empty-project copy

### Requirement: Project selector leads the Find slot

On every subpage with a project selector (Goals, Insights, Schedule, Today, HSE, HRE), the project selector SHALL be the first control of the page toolbar's Find slot (`app-page-layout`), after only the event switcher on a one-event-at-a-time page (HSE, HRE), and SHALL show its selected value as text at every width. No subpage is exempt.

#### Scenario: Project selector leads the toolbar

- **WHEN** a subpage renders a project selector
- **THEN** it is the first control in the page toolbar's Find slot (after the event switcher, if any) and shows its selected project's name, also below 768px

### Requirement: Goals controls form one toolbar on desktop

At or above the 768px desktop breakpoint, Goals SHALL render the page toolbar (`app-page-layout`) and no other row of controls. Its Find slot SHALL hold, in order, the project select, the status filter, the Type filter and, in Cards view, the Select goals button (`goal-bulk-actions`; the desktop table has no select mode); its View slot SHALL hold Layout, Group by, Sort, Season fit and Collapse all; its Actions slot, at the far right, SHALL hold the filled Create Goal action. Planning Settings SHALL be the page header's Settings button. The bulk actions SHALL NOT render in the toolbar; they live in the select bar (`goal-bulk-actions`). When the window is too narrow for one line, the View and Actions slots SHALL wrap together under Find, still at the right, so Create Goal is never alone on a line.

#### Scenario: Desktop Goals renders one toolbar

- **WHEN** Goals is viewed at or above the 768px breakpoint outside select mode
- **THEN** the toolbar holds the project select, status filter, Type filter and (in Cards view) Select goals on the left, Layout, Group by, Sort, Season fit and Collapse all toward the right, Create Goal at the far right, and no bulk actions; Settings sits at the right end of the page header

#### Scenario: Select goals opens the select bar

- **GIVEN** desktop Cards view
- **WHEN** the user presses Select goals
- **THEN** the select bar appears at the top of the list (the bulk actions join it once a goal is selected), Select goals leaves the toolbar, and Stop selecting brings it back

### Requirement: Goals list controls are URL state

The Goals status filter and Type filter SHALL be the `status` and `type` query parameters of `/plan/goals`, written by replacing the current history entry. A missing parameter means the control's default (status All statuses, all types); an unrecognized value is treated as the default and dropped from the URL. The Group selection stays persisted per browser, not in the URL.

#### Scenario: Reload keeps the filters

- **GIVEN** the user set the status filter to Reached and the Type filter to Rank on `/plan/goals`
- **WHEN** they reload the page
- **THEN** the URL still carries `status` and `type`, the status filter reads Reached, the Type filter reads Rank, and the list is filtered accordingly

#### Scenario: Filter links are shareable

- **WHEN** the user opens `/plan/goals?project={id}&status=paused`
- **THEN** the list shows that project's Paused goals with the status filter reading Paused and that project's chip selected

#### Scenario: Changing a filter adds no history entry

- **GIVEN** the user is on `/plan/goals` having arrived from `/home`
- **WHEN** they change the status filter twice and then press Back
- **THEN** Back returns to `/home`

#### Scenario: Unknown filter value falls back to the default

- **WHEN** the user opens `/plan/goals?status=nope`
- **THEN** the status filter reads All statuses, the list shows every non-archived goal, and the URL is replaced without the `status` parameter

#### Scenario: Fresh load without parameters uses the defaults

- **WHEN** the user opens `/plan/goals` with no `status` or `type` parameter
- **THEN** the status filter reads All statuses and the Type filter all types

### Requirement: Goals explains its priority order in the page tour

Goals SHALL NOT show a priority-order explanation in its toolbar or above the list. Its page tour's reorder step SHALL explain that goals are in the account-wide priority order, that dragging an Active or Paused goal moves it (on mobile, after tapping Reorder), that each drop saves at once and applies to every project, Today, Raids Plan and Insights, that in a project each number is the goal's account-wide position so numbers can skip, and that dragging needs Sort set to Priority.

#### Scenario: No info icon in the toolbar

- **WHEN** Goals renders at either breakpoint
- **THEN** the toolbar has no order info icon and no explanation paragraph renders above the list

#### Scenario: The tour explains the order

- **WHEN** the user runs the Goals page tour
- **THEN** its reorder step explains the account-wide order, where a move applies, the skipping numbers in a project, and that dragging needs Sort set to Priority

### Requirement: Goals sorts by priority, finish date, raid duration or progress

Goals SHALL offer **Sort** in the toolbar's View slot after Group by: a labelled select (`app-page-layout`) with Priority (the account-wide priority order, the default), Finish date (the estimated finish date in the plan, soonest first; goals without an estimate last, in priority order), Quickest to finish (the days of raids each goal needs once it starts getting energy, its first raid day through its done day, shortest first; goals with no raids or no estimate last, in priority order) and Closest to done (the progress percentage each goal shows, highest first; goals already reached and goals that show no percentage last, in priority order; equal percentages keep priority order). The choice SHALL be remembered per device.

Group by SHALL follow the sort: groups appear in the order of their first goal in the sorted list, and goals inside a group keep the sorted order. Grouping SHALL NOT reorder goals by goal type.

Goals can be dragged only in priority order. While Sort is not Priority:

- drag handles, the row menu's move items and the mobile Reorder toggle SHALL be unavailable, and leaving Priority SHALL end reorder mode;
- while goals are listed, a notice above the list SHALL name the sort in effect (finish date, quickest to finish or closest to done) and say that goals therefore cannot be dragged to change their priority, with a **Sort by priority** action that sets Sort to Priority.

A stored grouping value that is no longer offered SHALL fall back to None.

#### Scenario: Finish date order

- **GIVEN** goals A (priority 1, finishing in 30 days), B (priority 2, finishing in 5 days) and C (priority 3, no estimate)
- **WHEN** the user sets Sort to Finish date
- **THEN** the list reads B, A, C and the choice is kept on the next visit from this device

#### Scenario: Duration order

- **GIVEN** goals A (priority 1, raided from day 1 to day 9), B (priority 2, raided from day 10 to day 11) and C (priority 3, needing no raids)
- **WHEN** the user sets Sort to Quickest to finish
- **THEN** the list reads B (2 days), A (9 days), C, and drag handles are unavailable

#### Scenario: Closest to done order

- **GIVEN** goals A (priority 1, 20%), B (priority 2, reached), C (priority 3, 80%), D (priority 4, no percentage) and E (priority 5, 20%)
- **WHEN** the user sets Sort to Closest to done
- **THEN** the list reads C, A, E, B, D, and the notice above it says goals are sorted by closest to done

#### Scenario: Type groups follow the sort

- **GIVEN** Group by Type and a priority order whose first goal is an Ability goal, then an Upgrade, a Rank and an Ascension goal
- **WHEN** Goals renders with Sort Priority
- **THEN** the groups read Ability, Upgrade, Rank, Ascension, each holding its goals in priority order

#### Scenario: The notice restores reordering

- **GIVEN** Sort is Finish date
- **WHEN** the user presses Sort by priority in the notice above the list
- **THEN** Sort reads Priority, the notice goes away and drag handles return

### Requirement: Group by type lists Machine of War levelling with Rank

Under Group by Type, on Goals and in a project's Manage goals sheet, a Machine of War's Ability goal SHALL be listed in the Rank section, as V1 did, and a Character's Ability goal SHALL stay in the Ability section. The Rank section's heading SHALL read "Rank and Machines of War" while it holds at least one Machine of War goal, and "Rank" otherwise.

#### Scenario: A Machine of War's Ability goal joins Rank

- **GIVEN** Group by Type and goals: a Character Rank goal, a Character Ability goal and a Machine of War Ability goal
- **WHEN** Goals renders
- **THEN** a section headed "Rank and Machines of War" holds the Rank goal and the Machine of War goal, and the Ability section holds only the Character's Ability goal

#### Scenario: The Rank heading stays plain without a Machine of War

- **GIVEN** Group by Type and only Character goals
- **WHEN** Goals renders
- **THEN** the Rank section is headed "Rank"

### Requirement: Project-aware pages share one remembered project selection

Insights, Schedule and every Dailies page that offers the project selector (Raids, HSE, HRE, Event shop) SHALL share one project selection, defaulting to "All goals". Choosing or clearing a project on one of them SHALL apply on all. The choice SHALL be kept per browser across reloads, as account data that sign-out removes, and SHALL NOT follow the Goals page's project scope. No project SHALL be pre-selected for its type or status, including Default.

#### Scenario: Insights opens on all goals

- **GIVEN** the account has a Default project and other projects
- **WHEN** the user opens Insights with no project chosen before
- **THEN** Insights shows all goals with "All goals" selected in its project selector

#### Scenario: A project picked on Dailies is selected on Insights

- **GIVEN** the user selected project B on Dailies > Raids
- **WHEN** they open Insights
- **THEN** Insights shows project B selected

#### Scenario: Browsing a project does not set the filter

- **GIVEN** the user opens `/plan/goals?project={B}`
- **WHEN** they later open Insights with no project chosen before
- **THEN** Insights shows "All goals", not project B

#### Scenario: Reload keeps the selection

- **GIVEN** the user selected project B on Shops
- **WHEN** they reload the page and open Shops
- **THEN** Shops shows project B selected

### Requirement: A remembered project falls back to all goals

A remembered project that the loaded project list no longer has, or that is archived, SHALL apply as "All goals". While the list loads the remembered project SHALL apply; when the list fails to load, "All goals" SHALL apply and the remembered project SHALL be kept for a later load. When storage is unavailable the choice SHALL still apply for the visit (see `browser-storage-resilience`).

#### Scenario: A deleted project falls back to all goals

- **GIVEN** the user selected project B, and project B has since been deleted
- **WHEN** they open Insights
- **THEN** Insights shows "All goals"

#### Scenario: An archived project falls back to all goals

- **GIVEN** the user selected project B, and project B has since been archived
- **WHEN** they open Dailies > Raids
- **THEN** Today shows "All goals"

### Requirement: A link opens Insights on one project

`/plan/insights?project=<id>` (a project card's "Project summary") SHALL open Insights with that project applied from the first render, make it the shared, remembered selection ("Project-aware pages share one remembered project selection"), and then drop the parameter from the URL by replacing the history entry, so the page's project selector owns the choice from then on. A linked project that is unknown or archived SHALL apply as "All goals", as a remembered one does.

#### Scenario: A project card's link opens Insights on that project

- **GIVEN** Insights last had project A selected
- **WHEN** the user follows project B's "Project summary" link
- **THEN** Insights shows project B selected, the URL reads `/plan/insights`, and Schedule and Dailies now show project B too

#### Scenario: A link to an archived project

- **WHEN** the user opens `/plan/insights?project=<id>` for an archived project
- **THEN** Insights shows "All goals"

### Requirement: Mark all done on the Reached status

While the status filter is "Reached", the toolbar's Find slot SHALL offer **Mark all done**, on desktop and mobile, with a count badge of the goals it would act on; no other status shows it. It SHALL act on every reached Active or Paused goal the current filters show, including those in collapsed groups, and SHALL be disabled when there is none, while goals load, and while its request runs. Activating it SHALL set all of them to Completed in one request, with no confirmation, because its toast offers Undo (see `goal-status-actions`), and SHALL move keyboard focus to the goals list.

#### Scenario: Marking every reached goal done

- **GIVEN** the status filter is "Reached" and shows 2 goals
- **WHEN** the user activates Mark all done
- **THEN** one request sets both goals to Completed, the list shows its filtered-empty state, and a toast says 2 goals are marked done and offers Undo

#### Scenario: Only the goals in view

- **GIVEN** project A is selected, the status filter is "Reached", and another project holds a reached goal
- **WHEN** the user activates Mark all done
- **THEN** only project A's reached goals are marked done

#### Scenario: Not offered on other statuses

- **WHEN** the status filter is any value other than "Reached"
- **THEN** the toolbar shows no Mark all done
