# project-management Specification

## Purpose

Makes Projects a list/detail pair of routes: `/goals/projects` for browsing, creating, and managing projects, and `/goals/projects/{id}` for one project's own row plus its goal table — separating "manage a project" from "choose which project's goals to view" into two distinct routes instead of two controls competing for the same page.

## Requirements

### Requirement: Creating and editing a project uses a form dialog

The list route SHALL provide a "Create project" affordance and, on each project row, an "Edit" action. Both SHALL open the same form (name, description, color, for a non-Default project Related to — see `project-event-target` — and Raid order, see `project-raid-order`) in a form-width dialog (centered at or above 768px, a bottom sheet below) — "Create project" with empty fields except the color and Raid order set to Same as account, "Edit" pre-filled with that row's project. The dialog SHALL end with Cancel and the primary action (Create project or Save project). Submitting the form SHALL save the change and close the dialog without navigating away from the current route; Cancel SHALL close it without saving. The Projects page SHALL be the only surface offering a Create project action; the Legendary Event plan wizard MAY create a project with an event target as part of the plan it creates.

#### Scenario: Creating a project

- **WHEN** the user activates "Create project", fills in a name in the opened dialog, and submits
- **THEN** the new project appears as a row in the list and the dialog closes

#### Scenario: Editing a project

- **WHEN** the user activates "Edit" on a project row, changes its name in the opened dialog, and submits
- **THEN** the project row reflects the new name and the dialog closes

#### Scenario: A new project starts with an unused color

- **GIVEN** projects already using the red and blue presets
- **WHEN** the user opens "Create project"
- **THEN** the color field holds one of the other presets, never gray, picked once so it does not change while the form is open; the user can change or clear it

#### Scenario: Goals offers no project creation

- **WHEN** the user opens the Goals page at either breakpoint
- **THEN** no New project or Create project action is rendered there

#### Scenario: Raid order

- **WHEN** the user opens a project's form, picks Combined under Raid order and saves
- **THEN** the hint under the choice says what Combined does, and raid plans and goal dates follow the project's new order

### Requirement: No bulk pause/resume on Projects

No surface SHALL provide a control that pauses or resumes every goal in a project at once by virtue of its membership — not the Projects page, its row menus, nor the Goals page scoped to a project. Pausing or resuming SHALL be available only per goal from that goal's own row menu, or over an explicit selection of goals the user has checked (`goal-bulk-actions`); a project scope on the Goals page narrows what can be selected but never acts on the project as a whole.

#### Scenario: No project-wide pause/resume control is present

- **WHEN** the user opens the Projects page, any project row's overflow menu, or the Goals page scoped to a project
- **THEN** no "Pause all" or "Resume all" control is rendered

#### Scenario: Selection-based bulk pause is allowed inside a scope

- **GIVEN** the Goals page is scoped to project B and the user has selected three of its goals
- **WHEN** the user activates the bulk Pause action
- **THEN** exactly those three goals are paused, and the project's other goals are untouched

### Requirement: No project exists yet

When no projects exist, the dashboard SHALL explain that projects organize subsets of account goals without changing execution order and provide a prominent Create project action. It SHALL not render empty project sections or metrics.

#### Scenario: Empty dashboard teaches projects

- **WHEN** a user with no projects opens the dashboard
- **THEN** explanatory copy and Create project are shown without implying projects are alternative plans

#### Scenario: Empty project list prompts creation

- **WHEN** the user opens the dashboard with no projects
- **THEN** Create project appears without project sections, rows, metrics, or a goal table

### Requirement: The list route has no redundant page heading

The list route SHALL NOT render its own "Projects" (or equivalent) page title — the shared section header already identifies the page.

#### Scenario: No duplicate title renders

- **WHEN** the user opens the list route
- **THEN** the page's own content contains no repeated "Projects" heading beyond the shared section header above it

### Requirement: Project cards communicate planning value

Every project card SHALL show color, name, description when present, and a goal/unit summary ("3 units · 5 goals", each count pluralized) derived from the project's `goalIds` joined with the loaded goals list — no per-project read. Every live (non-archived) card SHALL also show the same status line, whatever the project's kind, each fact only when it applies, in this order:

1. the deadline chip (`project-deadline`'s "Deadline chip");
2. the deadline fit count for a resolvable, not-ended deadline (`project-deadline-fit`);
3. "Done by <date> (in N days)", or "No date" when none of its goals can be estimated, with "N not estimated" when any are (`plan-completion-outlook`);
4. "N of M reached" (M is the project's goal count; a goal marked done counts as reached and never as blocked);
5. "N blocked" when above zero, in the warning tone, linking to Goals scoped to that project and filtered to Blocked (`/plan/goals?project=<id>&status=blocked`).

Every fact comes from the one global run (goal priority across every project), computed once for the page whenever a live project holds a goal. A fact is hidden only when it is zero or doesn't apply, never because of the project's kind. Archived cards show the goal/unit summary only. The status line sits outside the card's select button, since it holds links. The energy and upgrades left on a project are its own line beneath the status line ("Project cards summarize what is left"). Raids per day SHALL NOT be shown per project: they are shared across projects by goal priority. Identity and actions SHALL remain usable while the goals list or a summary calculation loads or fails; the status line shows a placeholder while the run computes.

#### Scenario: Summary loads progressively

- **GIVEN** project identity has loaded and the goals list or the summary calculation has not
- **WHEN** the card renders
- **THEN** identity/actions render with a summary skeleton

#### Scenario: One summary fails

- **WHEN** the goals list read fails
- **THEN** every card shows its identity with an unavailable/retry summary state, and one retry re-reads the goals list

#### Scenario: Targeted card shows its fit count

- **GIVEN** a project targets the Legendary Event Uthar and 2 of its 4 counted goals fit
- **WHEN** its card renders with summary data available
- **THEN** it shows "2 of 4 fit" beside the "LE · Uthar · starts in 18 days" chip

#### Scenario: Every live card shows the same facts

- **GIVEN** a custom project with 5 goals, 2 reached, 1 blocked and a latest estimated finish of Dec 26
- **WHEN** its card renders
- **THEN** it shows "Done by Dec 26 (in 19 days)" on Dec 7, "2 of 5 reached" and "1 blocked", the last linking to that project's blocked goals on Goals

#### Scenario: Zero blocked is hidden

- **GIVEN** a live project with no blocked goal
- **WHEN** its card renders
- **THEN** no blocked count is shown

### Requirement: Historical goals stay outside the in-flight ordering

Completed and Archived goals SHALL remain discoverable through the status filter, and SHALL NOT take part in the ordering that expresses the project's in-flight goal priority.

#### Scenario: Same unit has historical goals

- **GIVEN** a unit has Completed or Archived goals as well as in-flight ones
- **WHEN** the user selects the corresponding status filter
- **THEN** those goals are shown without taking a position in the project's in-flight goal priority ordering

### Requirement: The Default project is permanent

Every account SHALL have exactly one Default project. It SHALL be renamable and editable like any project, SHALL NOT be archived or deleted (no control offers either), and SHALL be the relocation destination defined by `goal-project-membership` ("Every goal retains at least one project membership"). It SHALL be listed first wherever projects are listed and SHALL carry a Default marker in project selectors and on the Projects page; the Goals page's scope chips list it first without a marker (see `goals-navigation`). No other project SHALL carry a special status: there is no Active or Current plan project.

#### Scenario: Default project cannot be archived

- **WHEN** the Default project's action menu renders
- **THEN** Archive is unavailable with explanatory text and no delete action exists

#### Scenario: Default project can be renamed

- **WHEN** the user edits the Default project's name
- **THEN** the new name is saved and it remains the Default project, listed first

#### Scenario: No project is special beyond Default

- **WHEN** any project surface renders
- **THEN** it shows no Active, Current plan, or Make current label or control for any project

### Requirement: The list route shows every project, Default first, without its goal table

The dashboard SHALL show the Default project first, other non-archived projects after it, and archived projects in a subdued section collapsed by default when non-archived projects exist. It SHALL explain a project as a named selection of account goals whose displayed order is a projection of global priority, and the Default project as the permanent home of goals that belong to no other project. The explanation SHALL be visible on arrival at both breakpoints. The dashboard SHALL NOT render a goal table.

#### Scenario: The Default project is immediately identifiable

- **WHEN** the dashboard renders
- **THEN** the Default project appears first with a visible Default label

#### Scenario: Archived projects do not compete for focus

- **GIVEN** available and archived projects exist
- **WHEN** the dashboard initially renders
- **THEN** archived projects are grouped in a collapsed section

#### Scenario: All projects are visible without extra navigation

- **WHEN** the user opens the list route
- **THEN** every owned project remains available, including archived projects in their expandable section, and no goal table is rendered

#### Scenario: The dashboard says what a project is

- **WHEN** the dashboard renders with at least one project
- **THEN** visible copy describes projects as organizational selections sharing the account's global priority

#### Scenario: The explanation is not hidden behind an interaction

- **WHEN** the dashboard renders at either breakpoint
- **THEN** the explanation is readable without hover, focus, or opening a control

### Requirement: Project lifecycle actions are Edit and Archive/Restore in an overflow menu

Project actions SHALL NOT render as an always-visible inline icon cluster. Edit, Archive/Restore and Delete SHALL appear in an accessible overflow menu. Archive SHALL be unavailable with explanatory text for the Default project, which is permanent (see "The Default project is permanent"), and Delete SHALL NOT be offered for it. Delete SHALL permanently remove a custom project, archived or not, only after an explicit confirmation that names the project and asks what happens to the goals that are in no other project: move them to the Default project (preselected) or delete them permanently. Goals that are also in another project SHALL always be kept there.

#### Scenario: Secondary actions are labeled

- **WHEN** a project action menu opens
- **THEN** applicable Edit, Archive or Restore, and Delete actions appear with text labels

#### Scenario: Archiving a project

- **GIVEN** a custom (non-default) project
- **WHEN** the user activates Archive from its action menu
- **THEN** the project moves to the archived section and offers Restore

#### Scenario: Restoring an archived project

- **GIVEN** an archived project
- **WHEN** the user activates Restore from its action menu
- **THEN** the project returns to the available-project section

#### Scenario: Deleting a project

- **GIVEN** a custom project, archived or not
- **WHEN** the user activates Delete from its action menu and confirms with the preselected "move to the Default project" choice
- **THEN** the project is removed from every project list, and its goals remain, those in no other project now in the Default project

#### Scenario: Deleting a project with its goals

- **GIVEN** a custom project with one goal only in it and one goal also in another project
- **WHEN** the user activates Delete, chooses to delete the goals, and confirms
- **THEN** the project and the first goal are gone, and the second goal remains in its other project

#### Scenario: Cancelling a delete

- **WHEN** the user activates Delete and then cancels the confirmation
- **THEN** nothing is sent and the project is unchanged

### Requirement: Projects can be reordered

The non-archived projects other than the Default project SHALL be reorderable on `/plan/projects` from each card's menu and in a reorder mode. The menu SHALL offer **Move up** and **Move down** where the project has a neighbour, and **Move to top** where it would differ from Move up. The page toolbar SHALL offer a **Reorder** button on every screen size, disabled with fewer than two reorderable projects. It turns the list into compact drag cards and becomes **Done**. In that mode the whole card SHALL be the drag surface, for mouse, keyboard and touch; on touch a drag SHALL start after a press and hold, so a swipe still scrolls. The Default project SHALL be shown first and fixed, and archived projects SHALL be hidden. On mobile a Done bar SHALL stay pinned to the bottom of the screen. Outside the mode the cards SHALL carry no drag grip. The Default project SHALL stay first, with no list moves, and archived projects SHALL have none. With fewer than two reorderable projects nothing SHALL be offered, and the mode SHALL end by itself. A move SHALL show at once and be saved as the complete order (`PUT projects/order`). Leaving the mode SHALL commit nothing further. A failed save SHALL put the previous order back with an error toast, and a stale one (the projects changed on another device) SHALL also refresh the list. The order is display order only: it SHALL NOT change goal priority, and every list that shows projects in list order (the Goals project scope, Home) SHALL follow it.

#### Scenario: Move a new project to the top

- **GIVEN** projects A, B and C listed after the Default project
- **WHEN** the user chooses Move to top on C's menu
- **THEN** the list shows the Default project, then C, A, B, and keeps that order after a reload

#### Scenario: Drag a project in the reorder mode

- **WHEN** the user chooses Reorder and drags B's card onto A's place
- **THEN** B is listed before A after the Default project, and choosing Done shows the full cards in that order

#### Scenario: Touch scrolling still works in the reorder mode

- **WHEN** a user on a phone swipes across the reorder cards without pressing and holding
- **THEN** the page scrolls and no card is picked up

#### Scenario: The Default project stays first

- **WHEN** the projects page renders with several projects
- **THEN** the Default project's menu offers no list moves, and in the reorder mode it is shown first and cannot be dragged

#### Scenario: A failed save is undone

- **WHEN** a reorder fails to save
- **THEN** the previous order returns and an error toast explains it

### Requirement: A project is viewed on the Goals page scoped to that project

The system SHALL NOT present a per-project goal detail route. A project's goals SHALL be viewed on the Goals page (`/plan/goals`) with that project selected in its project scope (see `goals-navigation`, "Goals project scope is URL state"). `/plan/projects/{id}` SHALL NOT be a route; it falls through to the app's existing not-found handling. Wherever another spec says "project detail route", "Project Detail", "a project's page", or "the detail route", it means the Goals page scoped to that project.

#### Scenario: The former detail path is not a route

- **WHEN** the user opens `/plan/projects/{id}`
- **THEN** the app treats it as an unknown route, the same as any other path it does not serve

### Requirement: The Projects row menu hosts every project-specific action

Each non-archived project row's overflow menu on `/plan/projects` SHALL offer, in order: **Create goal**, **Manage goals**, **Move goals…** (only when the project holds at least one in-flight goal; see `project-goal-moves`), the list moves **Move to top**, **Move up** and **Move down** (see "Projects can be reordered"), **Edit**, **Archive**, then **Delete** (the Default project offers neither Archive nor Delete; see "The Default project is permanent"). An archived project row's menu SHALL offer **Edit**, **Restore** and **Delete** only. Create goal SHALL open goal creation with that row's project preselected (see `goal-creation-entry-points`). Manage goals SHALL open the bulk membership surface for that row's project. Activating Create goal, Manage goals or Move goals… SHALL NOT navigate away from the Projects page.

#### Scenario: A live project's menu lists the four actions

- **WHEN** the user opens the overflow menu of a non-archived, non-Default project row that holds in-flight goals
- **THEN** Create goal, Manage goals, Move goals…, Edit, and Archive appear, in that order, with text labels, followed by Delete

#### Scenario: Manage goals opens for that row's project

- **GIVEN** two projects A and B are listed
- **WHEN** the user chooses Manage goals on project B's row
- **THEN** the bulk membership surface opens for project B, the URL stays `/plan/projects`, and closing it returns to the unchanged list

#### Scenario: Create goal preselects that row's project

- **WHEN** the user chooses Create goal on a non-default project's row
- **THEN** the goal-creation sheet opens with that project preselected as the goal's membership, and the URL stays `/plan/projects`

#### Scenario: An empty project has no Move goals to top

- **WHEN** the user opens the menu of a project with no in-flight goals
- **THEN** Move goals… is not offered

#### Scenario: An archived project's menu is lifecycle-only

- **WHEN** the user opens the overflow menu of an archived project row
- **THEN** Edit, Restore and Delete appear, and neither Create goal, Manage goals nor Move goals… is offered

### Requirement: A project row opens that project on Goals

Activating a project card outside its controls SHALL navigate to `/plan/goals?project={id}` for that project. Card controls SHALL NOT navigate.

#### Scenario: Card opens the scoped Goals page

- **WHEN** the user activates a project card outside its controls
- **THEN** the app navigates to `/plan/goals?project={id}` and the Goals page renders with that project's chip selected

#### Scenario: Card action does not navigate

- **WHEN** the user invokes an overflow action
- **THEN** that action runs without also opening the card

### Requirement: Manage goals assembles membership in bulk

The Projects page SHALL provide, from each non-archived project row's overflow menu, a Manage goals action that edits memberships for multiple existing goals of that project without visiting each goal individually. The surface SHALL list the profile's goals in account-wide priority order (`Goal.GlobalPriority`), with search and grouping by unit or goal type; it SHALL NOT offer a separate sort. Current membership SHALL come from the project's `goalIds` in the loaded project list; no per-project member read SHALL be issued. It SHALL distinguish current membership from pending additions and removals and SHALL show a review summary before one explicit save. The save SHALL apply the complete reviewed set atomically. A stale-set or last-membership rejection SHALL identify the problem, preserve the draft, and allow the user to refresh/reconcile before retrying; membership is never rejected for an occupied slot (slots are per account, see `goal-project-membership`). Membership changes SHALL NOT change goal status, target, or canonical global priority.

#### Scenario: Several goals join a project in one save

- **GIVEN** the user opened Manage goals from a project's row
- **WHEN** they select three nonmember goals and save
- **THEN** all three belong to the project and every unchanged membership remains

#### Scenario: Existing membership is visible while assembling

- **GIVEN** the project already contains some listed goals
- **WHEN** the surface renders
- **THEN** current membership and any pending add/remove state are visibly distinguishable, with no request beyond the goals and projects the page already holds

#### Scenario: Search narrows the assembly list

- **WHEN** the user searches by unit or goal type or changes the grouping
- **THEN** matching goals are shown without clearing pending selections hidden by the filter

#### Scenario: Concurrent membership changes are not discarded

- **GIVEN** the project's membership changed elsewhere after the surface was opened
- **WHEN** the user submits the reviewed set
- **THEN** no replacement occurs; the user sees a stale-set conflict and can compare refreshed current membership with their preserved draft before retrying

#### Scenario: Any in-flight goal can be selected

- **GIVEN** the project contains an Active Bellator Silver3 Rank goal
- **WHEN** assembly lists the account's other in-flight goals
- **THEN** every one of them can be selected; no goal is blocked for a slot

#### Scenario: Assembly does not remove members

- **WHEN** the user leaves existing members selected and saves additions
- **THEN** those existing members remain; only members explicitly marked for removal are removed

#### Scenario: Added goals do not reorder existing units

- **GIVEN** goals have an established canonical account-wide order
- **WHEN** the user adds or removes project memberships and saves
- **THEN** the canonical order and relative position of every goal remain unchanged, and a newly added goal appears in the scoped Goals view at its existing global position

#### Scenario: Several removals and additions in one save

- **WHEN** the user marks two current members for removal, three goals for addition, reviews the summary, and saves
- **THEN** all five membership changes commit together or none commits if any validation fails

#### Scenario: Removing the only membership is blocked

- **WHEN** a pending removal would leave a goal in no project
- **THEN** the save is rejected without applying other changes and the affected goal is identified with guidance to add it to another project first (the Default project is always available)

#### Scenario: Pending selection survives navigation within the list

- **WHEN** the user filters, groups, or scrolls the list after making selections
- **THEN** the review summary and eventual saved set retain those selections

### Requirement: The Projects page is responsive

At or above 768px, project cards SHALL use a comparison-friendly grid. Below 768px, cards SHALL stack and primary actions SHALL remain labeled and touch-sized.

#### Scenario: Desktop grid

- **WHEN** the Projects page renders at or above 768px
- **THEN** project cards render in a grid that allows comparing projects side by side

#### Scenario: Mobile stack

- **WHEN** the Projects page renders below 768px
- **THEN** project cards stack vertically and the New project action and each row's overflow trigger remain labeled (visibly or accessibly) and touch-sized

### Requirement: Project creation respects the project cap

The API keeps at most 100 non-archived projects. Creating a project from the Projects sheet or from a goal's project picker SHALL check the loaded project list first: at 100 non-archived projects nothing is sent and a translated message asks the user to archive one. A `projectLimitReached` from the API SHALL show the same message.

#### Scenario: Creating the 101st project

- **WHEN** 100 projects are not archived and the user creates another
- **THEN** no request is sent and the message "You already have 100 projects that are not archived. Archive one to make room." shows

### Requirement: Project cards show unit portraits

Each project card on the Projects page SHALL show round portraits of the first 4 distinct units among the project's in-flight goals, ordered by the global priority of each unit's highest goal, followed by "+N" when more units exist, beside the colour dot. They come from the goals list the card already joins, with no extra read. A project with no in-flight goals shows no portraits. While the goals list loads the portraits are part of the summary skeleton.

#### Scenario: Six units

- **GIVEN** project Chaos Core has in-flight goals for Kharn, Abaddon, Typhus, Lucius, Ahriman and Angrax, in that priority order
- **WHEN** its card renders
- **THEN** it shows the portraits of Kharn, Abaddon, Typhus and Lucius, then "+2"

### Requirement: Project cards summarize what is left

On the Projects page, a live card with at least one goal SHALL show one line beneath its status line once the global run is ready: the energy and base upgrade materials still to farm for the project's goals ("12,400 energy · 86 upgrades to farm", a zero figure left out, "Nothing left to farm" when both are zero), then a "Project summary" link to `/plan/insights?project=<id>`. The figures are the project's goals' share of the one global run, the same totals Insights shows with that project selected; a goal in two projects counts in both. XP books are not part of the line. When the run fails, the line SHALL NOT be shown. Home's rows leave the line out.

#### Scenario: Summary line links to the project's Insights

- **GIVEN** a live project whose goals need 12,400 energy and 86 upgrades in the global run
- **WHEN** its card renders on the Projects page
- **THEN** beneath the status line it shows "12,400 energy · 86 upgrades to farm" and a "Project summary" link to `/plan/insights?project=<id>`

#### Scenario: Nothing left to farm

- **GIVEN** a live project whose goals need no energy and no upgrades
- **WHEN** its card renders on the Projects page
- **THEN** the summary line reads "Nothing left to farm" beside the "Project summary" link

#### Scenario: No summary line when the run fails

- **WHEN** the global run fails
- **THEN** no card shows the summary line
