## ADDED Requirements

### Requirement: Bulk Mark done closes the reached goals of the selection

The select bar SHALL offer **Mark done** on both platforms, after Resume, following the same rules as the other bulk actions: disabled with nothing to act on, a count badge, and an accessible name that says the count in words. It SHALL be enabled only when at least one selected goal is Reached and Active or Paused, and SHALL set exactly those goals to Completed in one atomic request, skipping the rest of the selection and any goal whose own request is in flight. It SHALL ask no confirmation: its toast offers Undo (see `goal-status-actions`). When it finishes, the selection SHALL be cleared.

#### Scenario: Mixed selection

- **GIVEN** the selection holds one unreached Active goal, one reached Active goal and one reached Paused goal
- **WHEN** the user activates Mark done
- **THEN** one request sets the two reached goals to Completed, the unreached goal is untouched, and nothing is selected

#### Scenario: Nothing reached in the selection

- **GIVEN** every selected goal is unreached
- **WHEN** the select bar renders
- **THEN** Mark done is shown and disabled

## MODIFIED Requirements

### Requirement: Bulk actions are enabled by the selection

The bulk actions SHALL be Pause, Resume, Mark done, Add to project and Delete, on both platforms, plus Remove from project while the Goals page is scoped to a project (see "Remove from project takes the selection out of the scoped project"). The bulk actions SHALL render only in the select bar. With no goal selected each SHALL be disabled: in the bottom bar (phones) and in desktop Cards' top bar, which show from the start of select mode; the desktop table shows its top bar only once a goal is selected. With a non-empty selection: Pause SHALL be enabled only when at least one selected goal is Active and not Reached; Resume SHALL be enabled only when at least one selected goal is Paused and not Reached; Mark done SHALL be enabled only when at least one selected goal is Reached and Active or Paused; Add to project and Delete SHALL be enabled for any non-empty selection; Remove from project SHALL be enabled once the account's projects have loaded (a goal's memberships are part of the goals list, so they are always known with the rows). Each enabled action SHALL show the count of goals it would act on as a count badge after its label (never "(3)" in the text), and its accessible name SHALL say it in words ("Pause, 3 selected"). An action SHALL act on the applicable subset of the selection and skip the rest without error: Pause skips goals that are not Active or are Reached, Resume skips goals that are not Paused or are Reached, Mark done skips goals that are not Reached. A goal whose own request is already in flight SHALL be skipped as well.

#### Scenario: Nothing selected

- **WHEN** select mode is on (below the mobile breakpoint, or in desktop Cards) and no goal is selected
- **THEN** every bulk action in the select bar is shown and disabled

#### Scenario: Nothing selected on desktop

- **WHEN** desktop Table view shows and no goal is selected
- **THEN** no select bar renders; the table header holds the select-all checkbox

#### Scenario: Only Paused goals selected

- **GIVEN** the selection holds two Paused goals and nothing else
- **WHEN** the select bar renders
- **THEN** Resume shows a 2 badge and is enabled, Pause and Mark done are disabled, and Add to project and Delete show a 2 badge and are enabled

#### Scenario: Mixed selection acts on the applicable subset

- **GIVEN** the selection holds two Active goals, one Paused goal and one Reached goal
- **WHEN** the user activates Pause
- **THEN** only the two Active goals are paused; the Paused and Reached goals are untouched and no error is shown

#### Scenario: Remove from project appears only while scoped

- **GIVEN** two goals are selected
- **WHEN** the select bar renders on the Goals page without a project scope, and again scoped to project A
- **THEN** the unscoped bar has no Remove from project action, and the scoped bar shows Remove from project with a 2 badge, enabled

### Requirement: Goals selects goals from checkboxes and a select bar

At or above the mobile breakpoint, Goals **Table** view SHALL have no select mode, like Gmail: every row SHALL always show its selection checkbox in its leading cell, the table header SHALL show a select-all checkbox, and from the first selection a select bar SHALL sit between the toolbar and the list, sticky at the top of the scrolling page while the list scrolls. With nothing selected no select bar renders. The toolbar SHALL NOT show Select goals in desktop Table view.

Desktop **Cards** view and every view below the mobile breakpoint SHALL keep a select mode, entered from a **Select goals** button with an icon and a text label in the toolbar's Find slot, like Collection's Select units. The button SHALL always be present outside select mode, so the toolbar does not shift as goals load, and SHALL be disabled while goals load or when no row is visible. In select mode every goal card and table row SHALL show a selection checkbox (in Table view in the row's leading cell, in Cards view first in the card header), and the Select goals button SHALL be hidden until select mode ends. Outside select mode no checkbox or select bar renders there.

The select bar uses the shared floating bar surface (`bg-popover`, a `ring-primary` outline, a large shadow):

- **Top (desktop, Table and Cards):** the number of selected goals, the bulk actions as labelled ghost buttons (Pause, Resume, Mark done, Add to project, Delete, and Remove from project while scoped) and **Clear selection**, each disabled while it has nothing to act on. In desktop Cards' select mode it SHALL show from the moment select mode starts, with a select-all checkbox first (Cards have no header to hold it) and **Done** last. In Table view it SHALL show only while something is selected, without a select-all checkbox (the header holds it). There is no select-all menu.
- **Bottom (below the mobile breakpoint):** a pill pinned to the bottom of the viewport with the number of selected goals in the foreground colour, **Select all goals**, the bulk actions in a row of their own that wraps when the bar is too narrow for it, and **Done**; no action SHALL reach outside the pill; Table view's header SHALL show a select-all checkbox in select mode.

Behaviour:

- Toggling a goal's checkbox SHALL add or remove that goal from the selection without triggering any other control of its row or card.
- Shift-clicking a checkbox SHALL select every visible goal between the last goal ticked and that one, in list order, keeping the rest of the selection.
- Select all goals and the select-all checkbox SHALL select every currently visible goal, across every group, when not all are selected, and clear the selection when all are. The select-all checkbox SHALL render as indeterminate while some but not all are selected.
- Clear selection, and Escape while something is selected on desktop, SHALL clear the selection without leaving the view.
- Switching between Table and Cards view SHALL keep the selection; desktop Cards stays in select mode while anything is selected.
- A Reached goal SHALL be selectable like any other. Whether each bulk action applies is decided per action (see "Bulk actions are enabled by the selection").
- Each checkbox SHALL have an accessible name identifying the goal, or the select-all action.
- Done SHALL end select mode and discard the selection.
- Below the mobile breakpoint, select mode and reorder mode SHALL be mutually exclusive: entering either SHALL exit the other.

#### Scenario: The desktop table needs no select mode

- **GIVEN** desktop Table view
- **WHEN** the Goals list renders
- **THEN** every row shows a checkbox, the table header shows the select-all checkbox, no select bar renders, and the toolbar has no Select goals

#### Scenario: Shift-click selects a range

- **GIVEN** desktop Table view showing goals #1 to #5 and the user has ticked #1
- **WHEN** the user Shift-clicks #4's checkbox
- **THEN** #1, #2, #3 and #4 are selected and the bar reports four

#### Scenario: Escape clears the selection

- **GIVEN** desktop Table view with two goals selected
- **WHEN** the user presses Escape
- **THEN** nothing is selected and the top select bar is gone

#### Scenario: Entering select mode

- **GIVEN** desktop Cards view, or any view below the mobile breakpoint
- **WHEN** the user presses Select goals
- **THEN** each card or row gains a checkbox and the select bar appears with "0 selected" and the bulk actions disabled: on desktop at the top with the select-all checkbox, Clear selection (disabled) and Done; on phones at the bottom with Select all goals and Done

#### Scenario: Selecting two goals

- **GIVEN** select mode is on
- **WHEN** the user checks two goals in Table or Cards view
- **THEN** both are selected, the select bar reports two selected goals, and no other control (drag handle, menu, status chip) was activated

#### Scenario: Select all across groups

- **GIVEN** Group by is Type and the visible goals span three groups
- **WHEN** the user presses Select all goals or the select-all checkbox
- **THEN** every goal in all three groups is selected, and pressing it again clears the selection

#### Scenario: The selection survives a view switch

- **GIVEN** two goals are selected in Cards view
- **WHEN** the user switches to Table view, and back
- **THEN** the same two goals are selected and the select bar still reports two each time

#### Scenario: Done discards the selection

- **GIVEN** select mode is on with two goals selected
- **WHEN** the user presses Done
- **THEN** select mode ends, no checkbox or select bar remains (Cards, phones), Select goals is back in the toolbar, and re-entering select mode starts with nothing selected

#### Scenario: Entering reorder mode leaves select mode on mobile

- **GIVEN** a mobile viewport in select mode with one goal selected
- **WHEN** the user taps Reorder
- **THEN** the reorder cards and reorder bar render, select mode is off, and its selection is discarded

#### Scenario: Select goals is present but disabled with nothing to select

- **GIVEN** the goal list is still loading, or the current filters match no goal
- **WHEN** Goals renders
- **THEN** Select goals renders in the toolbar, disabled
