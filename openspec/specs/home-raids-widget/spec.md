# home-raids-widget Specification

## Purpose

Gives players a compact, location-first view of what's still worth raiding today for all their Active goals, without leaving the home page or wading through Today's per-goal grouping.

## Requirements

### Requirement: Home page renders Daily Raids after Right now

The authenticated home page SHALL render Daily Raids directly after Right now. At or above the 1024px (`lg`) breakpoint it SHALL share one row of three equal columns with Your Projects and Upcoming events, in the order Daily Raids, Your Projects, Upcoming events; below 1024px it stacks full width before Upcoming events (see `home-events-widget` "Home renders Right now and Upcoming events cards"). Its locations SHALL be listed one per row (a single column) at every width, each with the location and reward icons at the same size as the event icons of Upcoming events.

#### Scenario: Desktop shows Daily Raids, Projects and Upcoming in one row

- **WHEN** a signed-in user opens `/home` at or above the 1024px breakpoint
- **THEN** Daily Raids renders in the first of three columns, beside Your Projects and then Upcoming events, below Right now and above the calendar

#### Scenario: Mobile stacks Daily Raids after Right now

- **WHEN** a signed-in user opens `/home` below the 1024px breakpoint
- **THEN** Daily Raids renders full width after Right now and before Upcoming events

### Requirement: The widget shows the real (energy-budget) schedule only, one row per location

The widget SHALL show only the locations included in today's real energy-budget schedule (the same schedule Today's main list computes) — it SHALL NOT include Today's Attempts, and it SHALL NOT include Bonus Raids while today's real energy spend is below the daily energy limit and the schedule still has a location to raid. Once every schedule location is raided out (or the schedule is empty) while Bonus Raids locations remain, the widget SHALL show those Bonus Raids locations instead, preceded by a short caption stating that nothing is left in today's plan, as Today shows Bonus Raids in the plan's place. Once that spend reaches or exceeds the limit, the widget SHALL mirror Today (see `daily-raids-today` — "Bonus Raids"): it SHALL show the Bonus Raids locations instead of the real schedule's, preceded by a short caption stating that the daily energy limit has been reached, and when no Bonus Raids location remains it SHALL show that caption with its explicit empty message. It decides this with the same rule Today uses, so both surfaces always agree. Each row SHALL represent one battle location, not one goal or one character: the location, the same "upgrades left" label Today shows for it (see `daily-raids-today` — "Today's raid schedule shows what is left to farm"; none when the node is planned up to its daily cap or a full day of its attempts would not cover the need), and its primary reward's icon followed by what the player holds of it against its target over the goals ("X/Y", as on Today; nothing when no goal targets it), with no unit portrait, goal-type icon, or character/goal label.

Each row SHALL present its location exactly as Today's own rows do (see `daily-raids-today` — "Campaign locations use the Character Lookup presentation"): the rows SHALL be grouped by campaign (with its difficulty) the way Today groups the same upgrades ("Today groups raids by campaign"), a group of several rows under one header with the campaign icon and the campaign's name, mirror qualifier and difficulty word ("Indomitus Mirror Elite") and each row naming just its battle ("Battle 36", with a challenge node's "B" suffix), and a lone row naming its location in full after the campaign icon. The widget SHALL NOT use a differently-formatted or compact location label, so that a location reads identically on Home and on Today.

A node whose real synced attempts today have already reached zero remaining SHALL be excluded, using the same real-attempts-based exclusion Today applies to its own schedule.

Assumptions:

- "Real energy-budget schedule" and node exhaustion follow the same daily-attempt-cap, shared-inventory, and real-synced-attempts rules already defined for Today's main schedule.
- The location presentation is owned by `daily-raids-today`; this requirement adopts it rather than defining a second one.
- When Bonus Raids replace the schedule (the daily energy limit being spent, or no schedule location left to raid) is owned by `daily-raids-today`; this requirement adopts it rather than defining a second rule.

#### Scenario: A location shows a plain row

- **GIVEN** a battle location is node 3 of the Indomitus Elite campaign, part of today's real schedule, planned below its daily cap while its goal still needs 3 of the upgrade, and a full day of attempts there is expected to drop at least 3
- **WHEN** the widget renders that location
- **THEN** it shows one row with the campaign icon reading "Indomitus Elite 3", "3 upgrades left", its primary reward icon and what the player holds of it against the target ("X/Y") — no unit portrait or goal label

#### Scenario: A location reads the same on Home as on Today

- **GIVEN** the same battle location appears both in the widget and in Today's own schedule
- **WHEN** both render
- **THEN** its group and label are identical in both places, not a compact form in one and a full form in the other

#### Scenario: An exhausted node is not shown

- **GIVEN** a battle location's real synced attempts today have reached zero remaining
- **WHEN** the widget renders
- **THEN** that location does not appear in the widget

#### Scenario: Bonus Raids and Today's Attempts are excluded

- **GIVEN** today's data includes Bonus Raids entries and Today's Attempts entries, today's real energy spend is below the daily energy limit, and the real schedule has a location with attempts left
- **WHEN** the widget renders
- **THEN** neither Bonus Raids nor Today's Attempts entries appear — only the real main schedule — and no limit-reached caption is shown

#### Scenario: Bonus Raids replace the schedule once the energy limit is spent

- **GIVEN** the daily energy limit is 288, the player's synced attempts today have spent 300 energy, and Bonus Raids has an entry at a location with attempts left
- **WHEN** the widget renders
- **THEN** it shows a caption saying the daily energy limit is reached followed by that Bonus Raids location as a row, no real-schedule locations, and Bonus Raids locations that are exhausted are still excluded

#### Scenario: Bonus Raids replace a raided-out schedule

- **GIVEN** today's real energy spend is below the daily energy limit, every real-schedule location is exhausted, and Bonus Raids has an entry at a location with attempts left
- **WHEN** the widget renders
- **THEN** it shows a caption saying nothing is left in today's plan followed by that Bonus Raids location as a row, and no limit-reached caption

### Requirement: Locations shared by more than one goal are combined into a single row

When two or more in-scope goals each plan a raid at the same battle location today, the widget SHALL show that location once, with its "upgrades left" count equal to the sum of what those goals still need of the row's primary reward there (no label once their combined planned raids reach the node's daily cap, or when a full day of its attempts would not be expected to drop that sum) — rather than once per contributing goal, as Today's own goal-grouped view does.

#### Scenario: Two goals share a node

- **GIVEN** Goal A still needs 2 and Goal B still needs 3 of the same upgrade at node 3 of Indomitus Elite, and their combined planned raids there stay below its daily cap
- **WHEN** the widget renders
- **THEN** that node appears once — "Indomitus Elite 3" — showing "5 upgrades left", instead of appearing once under each goal as Today does

#### Scenario: A single goal's location is unaffected

- **GIVEN** only one in-scope goal plans raids at a given location
- **WHEN** the widget renders
- **THEN** that location's row shows that goal's own "upgrades left" count unchanged

### Requirement: The widget scopes to all Active goals, matching Today

The widget SHALL compute its schedule from the same account-wide scope Today uses: every `Active`-status goal in the account, each once in canonical global priority order, regardless of project membership. It SHALL NOT select, default to, or depend on a project.

#### Scenario: Uses every project's Active goals

- **GIVEN** Active goals in several projects
- **WHEN** the widget loads
- **THEN** it shows the schedule for all of them, the same schedule Today shows

#### Scenario: Only Active-status goals contribute

- **GIVEN** the account has a mix of Active, Paused, Completed, and Archived goals
- **WHEN** the widget computes its schedule
- **THEN** only the Active goals' needs are reflected, matching Today's own goal-status scope

### Requirement: Empty and unavailable states are account-wide

When the account's Active goals have no farmable need for today, the widget SHALL show an explicit "nothing to raid today" message rather than an empty grid. When the player has no Active goals, it SHALL show guidance to create or resume a goal. The widget SHALL defer rendering until the real synced-attempts data it depends on has loaded, consistent with Today's own readiness gating.

#### Scenario: No farmable need today

- **GIVEN** the account's Active goals have no unmet farmable need
- **WHEN** the widget loads
- **THEN** it shows an explicit empty message, not a blank grid

#### Scenario: No Active goals exist

- **GIVEN** the player has no Active goals
- **WHEN** the widget loads
- **THEN** it shows guidance to create or resume a goal, not a project prompt

#### Scenario: Required data has not loaded yet

- **GIVEN** the player's real synced attempt data has not yet loaded
- **WHEN** the widget would otherwise render
- **THEN** it defers rendering until that data is available

### Requirement: The widget shows five locations on desktop and three on a phone, the rest on demand

The widget SHALL show the first 5 locations of its list at or above the 768px breakpoint and the first 3 below it (the Home card limit shared with Your Projects and Upcoming events). When more exist it SHALL show a "Show N more" control (N the hidden count) that reveals all of them and becomes "Show less", and exposes its state with `aria-expanded`. The expanded state is not persisted.

#### Scenario: Twelve locations

- **GIVEN** today's schedule has 12 locations
- **WHEN** the widget renders on desktop
- **THEN** 5 rows show with "Show 7 more"; activating it shows all 12 and the control reads "Show less"

#### Scenario: Twelve locations on a phone

- **GIVEN** today's schedule has 12 locations
- **WHEN** the widget renders below the 768px breakpoint
- **THEN** 3 rows show with "Show 9 more"

#### Scenario: Within the limit

- **GIVEN** today's schedule has 5 locations
- **WHEN** the widget renders on desktop
- **THEN** all 5 show and no toggle is rendered

### Requirement: The widget links to Today from its header

The widget header SHALL carry an "Open Today" link to `/dailies/raids`. The card itself SHALL NOT be a button or navigate as a whole, so its rows and the show-more control work on their own.

#### Scenario: Header opens Today

- **WHEN** the user activates "Open Today"
- **THEN** Today (`/dailies/raids`) opens; the widget passes no project to it

#### Scenario: Header opens Today at its plan on a phone

- **WHEN** the user activates "Open Today" on a phone
- **THEN** Today opens and, once its plan has loaded, scrolls the plan area (Today's plan, or Bonus raids in its place) into view below the sticky header, once for that visit
- **AND** on desktop Today opens at the top as before

#### Scenario: Card body does not navigate

- **WHEN** the user clicks the card outside the link and the toggle
- **THEN** nothing navigates

### Requirement: The widget header shows today's energy total

Once today's plan is ready, the widget header SHALL show today's real energy used against the daily energy, beside the title, with the energy icon and an accessible "Daily energy used" label. It SHALL use the same figures and format as Today's "Daily energy used" glance tile (see `daily-raids-today`), read from the same shared computation, so both always agree: "used / daily" with the used energy rounded, only the used energy when the daily energy is 0 or less (no limit), and the over-limit colour once the spend reaches the limit. It SHALL NOT be shown while the plan loads, when it fails to load, or when there is no plan (no active goals, nothing farmable).

#### Scenario: Same total as Today

- **GIVEN** 120 energy spent today and a daily energy of 288
- **WHEN** the widget renders
- **THEN** its header shows "120 / 288" with the energy icon, as Today's glance does

#### Scenario: Limit reached

- **GIVEN** 300 energy spent today and a daily energy of 288
- **WHEN** the widget renders
- **THEN** its header shows "300 / 288" in the over-limit colour

#### Scenario: No limit

- **GIVEN** a daily energy of 0 and 400 energy spent today
- **WHEN** the widget renders
- **THEN** its header shows "400" alone

#### Scenario: No plan

- **WHEN** the account has no active goals, nothing is farmable, or the plan is loading or failed to load
- **THEN** the header shows no energy total
