# global-goal-priority Specification

## Purpose

Presents one editable account-wide goal order and makes it the shared execution input for planning, while projects remain organizational filters.

## Requirements

### Requirement: Goals shows each in-flight goal once in priority order

The Goals page (`/plan/goals`) SHALL list goals in canonical account-wide priority order, with Active and Paused goals leading in that order, including Character and Machine-of-War goals from every project, unless Sort is set to another order (see `goals-navigation`'s "Goals sorts by priority, finish date, raid duration or progress"). A goal in multiple projects SHALL appear once. Paused goals SHALL remain visible with their state but SHALL not enter execution calculations. The view SHALL keep per-goal pause/resume and the Edit action (which opens the Edit goal dialog, where priority is also editable by position select; see `goal-edit-dialog`) available.

#### Scenario: Shared membership and mixed units

- **GIVEN** a Character goal in two projects and a Machine-of-War goal in one project
- **WHEN** Goals loads
- **THEN** each goal appears once in its stored order, with no unit grouping forced by the scheduler

#### Scenario: Paused goal

- **WHEN** a goal is Paused
- **THEN** it retains its visible order position but does not consume planning resources

### Requirement: Goals has distinct data states

The view SHALL distinguish initial loading, failed goal/order loading with retry, no in-flight goals, and a populated plan whose Active goals have no farmable demand. A missing project list SHALL not be mistaken for an empty global plan, because projects are not required to select execution scope.

#### Scenario: Account has no in-flight goals

- **WHEN** the goal request succeeds with no Active or Paused goals
- **THEN** the view shows an empty-goals state and a Create goal action

#### Scenario: Goal request fails

- **WHEN** the goal/order request fails
- **THEN** the view shows a load error and retry, not a no-goals state

#### Scenario: No farmable demand

- **WHEN** Active goals exist but all their needs are met or non-farmable
- **THEN** those goals remain visible and the plan reports no actionable farming rather than claiming there are no goals

### Requirement: Owner can reorder from Goals

Reordering SHALL be available only while Goals is sorted by Priority. At or above 768px, every Active or Paused goal on the Goals page SHALL then have an accessible drag handle that commits a completed move to the account-wide order. The handle is the shared drag grip: it sits first in the row's leading cell in Table view and first in the card header in Cards view, shows on hover or keyboard focus with a fine pointer (always with a coarse one), and is the only part of a row or card that starts a drag. In Cards view a goal SHALL be movable to any position in the grid, including across grid rows, and the other cards SHALL shift in reading order (left to right, then top to bottom) to preview the drop.

Below 768px, a dedicated reorder mode SHALL collapse cards to identity and target and provide touch-sized drag handles. Entering it SHALL bring the reorder list into the visible viewport, and a Done/exit affordance SHALL remain reachable while interacting with lower rows.

Each completed move SHALL commit without a separate Save. Done SHALL only exit the mode and SHALL not be necessary to persist a drop. Filtering or grouping SHALL not silently change priority: a drop is interpreted against the visible list (see the filtered-list scenarios) and hidden goals keep their relative order. A move SHALL preserve a goal's status, membership, target, and dependency, even if a dependent precedes its prerequisite.

#### Scenario: Desktop cross-project move

- **WHEN** a desktop user drags a goal from project B ahead of a goal in project A
- **THEN** the global order is saved and reflected across project projections

#### Scenario: Desktop Cards view move across grid rows

- **GIVEN** Cards view at a width that shows three cards per row, with goals A, B, C in the first row and D, E, F in the second
- **WHEN** the user drags F onto B's position
- **THEN** the saved order is A, F, B, C, D, E and the grid shows it in reading order, the same result as the equivalent drag in Table view

#### Scenario: Keyboard move in Cards view

- **GIVEN** Cards view with keyboard focus on a card's drag handle
- **WHEN** the user picks it up, moves it with the arrow keys and drops it
- **THEN** the move commits like a pointer drag and the pick-up, move and drop are announced to assistive technology

#### Scenario: Mobile reorder mode

- **WHEN** a mobile user enters reorder mode and moves a collapsed card
- **THEN** the move saves immediately and exiting mode restores full cards

#### Scenario: Entering mobile reorder brings work into view

- **WHEN** a mobile user activates Reorder while the goal list is below the viewport
- **THEN** the reorder list is scrolled into view and a useful list or mode target receives focus
- **AND** reduced-motion settings are respected

#### Scenario: Finishing after moving a lower card

- **WHEN** a mobile user completes a drag near the bottom of a long reorder list
- **THEN** the move is committed without pressing Done, its pending/error state is perceivable near the list, and Done remains reachable without scrolling back to the original header

#### Scenario: Project-level reorder appears in the plan

- **GIVEN** global order A, B, C, D, E and a project showing A, C, E
- **WHEN** the user drags E above C on that project's page
- **THEN** Goals shows A, B, E, C, D and every execution consumer uses that order

#### Scenario: Filtered plan

- **GIVEN** global order A, B, C, D, E and a status, Type, or project filter that shows only A, C, and E
- **WHEN** the user drags E above C
- **THEN** the saved global order is A, B, E, C, D: E takes C's position, goals between them shift one place toward E's vacated slot, and the hidden goals keep their relative order

#### Scenario: Grouped list

- **GIVEN** Group is set to a dimension and a goal's group shows it after a neighbour
- **WHEN** the user drags it above that neighbour within the same group
- **THEN** it takes the neighbour's global position exactly as in the filtered case; dropping across a group boundary is not offered, in Table or Cards view

#### Scenario: Goals without a handle

- **WHEN** the list shows Completed, Reached-but-not-in-flight, or Archived goals
- **THEN** those rows or cards have no drag handle and cannot be moved

### Requirement: Owner can move a goal from its row menu

On the Goals page, on desktop and mobile, the "⋯" menu of every Active or Paused goal row SHALL offer Move to top, Move up and Move down whenever at least two goals can be reordered. The neighbours a move steps over SHALL be the in-flight goals among the rows the current status, Type and project filters show, in global priority order, regardless of Group. Move up SHALL give the goal the global position of the previous such goal, Move down that of the next, and Move to top that of the first, as one move resolved like a drop, so hidden goals keep their relative order. An item SHALL be shown only where it has a target, and Move to top SHALL not be shown where it would equal Move up. A move SHALL commit at once, without Save, and SHALL be announced with the goal's new position in a polite live region; the moved row SHALL be highlighted briefly.

#### Scenario: Move up in an ungrouped list

- **GIVEN** global order A, B, C, D, E and no filter
- **WHEN** the user chooses Move up in E's row menu
- **THEN** the saved global order is A, B, C, E, D and the page announces "Moved to priority 4 of 5."

#### Scenario: Move up crosses a group boundary

- **GIVEN** global order A, B, C, D, E, Group set to type, A, C and E in one group and B and D in another
- **WHEN** the user chooses Move up in E's row menu
- **THEN** E takes D's global position and stays in its own group, showing its new priority number

#### Scenario: Move up past hidden goals

- **GIVEN** global order A, B, C, D, E and a filter that shows only A, C and E
- **WHEN** the user chooses Move up in E's row menu
- **THEN** the saved global order is A, B, E, C, D

#### Scenario: Items at the ends

- **WHEN** the user opens the menu of the first goal among the shown in-flight goals
- **THEN** it offers Move down but neither Move up nor Move to top, and the last goal's menu offers no Move down

#### Scenario: Goals that hold no position

- **WHEN** the user opens the menu of a Completed goal, or the list holds fewer than two Active or Paused goals
- **THEN** the menu offers no move items

### Requirement: Reorder conflicts are recoverable

The client SHALL submit the complete in-flight ID set with the loaded order revision. On a stale-set or stale-revision conflict it SHALL retain the user's attempted move, show that the list changed, refresh the canonical order, and require a reviewed retry; it SHALL not silently replay the move or show success.

#### Scenario: Goal created during drag

- **WHEN** a new goal is created after the plan loaded and before a drag commits
- **THEN** the move is rejected with refresh/review affordance and no false success state

### Requirement: One global active sequence drives all execution surfaces

Today, Raids Plan, Insights, and priority-sensitive goal/project estimates SHALL take the same Active-goal sequence filtered from canonical global order and SHALL allocate shared inventory, daily energy, and battle attempt caps once across that sequence. A project filter SHALL narrow presentation or summarize matching goal results from that global run; it SHALL NOT re-run an alternate project-only execution plan. All comparable schedule dates SHALL use that same reference date and calendar-day unit.

Assumptions:

- `planningSettings.dailyEnergy` is one account-wide daily energy budget; a battle's daily attempt cap is shared across all Active goals.
- Paused, Completed, and Archived goals do not consume resources or energy.
- Energy-free selected shop and Onslaught supply retains the source rules in `goal-farming-estimates`.

#### Scenario: Mixed Character and Machine-of-War demand

- **GIVEN** a Character Rank goal globally precedes a Machine-of-War Ability goal and both need the same farmable resource
- **WHEN** Today and Insights derive needs
- **THEN** the Character goal receives available owned inventory first and both surfaces report the same resulting per-goal need

#### Scenario: Project projection does not change schedule

- **WHEN** the user filters Insights to project B while Today shows the account-wide plan
- **THEN** Insights shows project B goals' outcomes from the global run, and Today's schedule and inventory allocations remain unchanged

### Requirement: Owner can move a goal to a typed priority from its row menu

On the Goals page, on desktop and mobile, the "⋯" menu of every Active or Paused goal row SHALL offer Move to priority… whenever at least two goals hold a global position, even when the filters show only that goal. It SHALL open a small dialog with one number field labelled with the allowed range (1 to the number of in-flight goals) and prefilled with the goal's current priority. Move SHALL be enabled only for a whole number in range that differs from the current priority, and SHALL give the goal the global position the goal at that priority holds, as one move resolved like the other row-menu moves (committed at once, announced, highlighted). The number SHALL count goals the filters hide.

#### Scenario: Move to a typed priority

- **GIVEN** global order A, B, C, D, E
- **WHEN** the user chooses Move to priority… in E's row menu and enters 2
- **THEN** the saved global order is A, E, B, C, D and the page announces "Moved to priority 2 of 5."

#### Scenario: Out-of-range or unchanged value

- **WHEN** the field holds the goal's current priority, 0, a number above the in-flight count, or a fraction
- **THEN** Move is disabled

### Requirement: Menu items are never clipped

Dropdown menu items SHALL show their full text; a menu SHALL be at least as wide as its content, its trigger and 8rem, within the available viewport width.

#### Scenario: Long project removal label

- **WHEN** the user opens a goal's "⋯" menu while the page is scoped to a project
- **THEN** "Remove from this project" is shown in full
