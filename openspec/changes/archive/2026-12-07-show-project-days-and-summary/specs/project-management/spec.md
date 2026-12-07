## MODIFIED Requirements

### Requirement: Project cards communicate planning value

Every project card SHALL show color, name, description when present, and a goal/unit summary ("3 units · 5 goals", each count pluralized) derived from the project's `goalIds` joined with the loaded goals list — no per-project read. Every live (non-archived) card SHALL also show the same status line, whatever the project's kind, each fact only when it applies, in this order:

1. the deadline chip (`project-deadline`'s "Deadline chip");
2. the deadline fit count for a resolvable, not-ended deadline (`project-deadline-fit`);
3. "Done by <date> (in N days)", or "No date" when none of its goals can be estimated, with "N not estimated" when any are (`plan-completion-outlook`);
4. "N of M reached" (M is the project's goal count);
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

## ADDED Requirements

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
