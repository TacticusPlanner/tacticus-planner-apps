# campaign-events-planner Specification

## Purpose

Defines Plan › Campaign Events: every campaign event ranked per track (Extremis, Standard) by how much of the plan it drops, with each needed material's node, energy and goals, and how the page is scoped and reached.

## Requirements

### Requirement: Campaign Events planner ranks every event per track

Plan › Campaign Events SHALL rank campaign events, running or not, per track: an **Extremis** tab (open by default) and a **Standard** tab, each labelled with its event count. Challenge nodes SHALL count toward their track. A track SHALL appear only when it drops a still-needed item of the plan. Tracks SHALL rank by share of the needed items, largest first, then by energy per item, least first.

#### Scenario: Ranking by share

- **GIVEN** Adepta Sororitas Extremis drops 29% of the plan's needed items and Blood Angels Extremis 25%
- **WHEN** the player opens the Extremis tab
- **THEN** Adepta Sororitas is ranked first, each row showing "<share> of needs" and its total energy

### Requirement: Campaign Events planner prices each need at the track's cheapest node

Each needed resource SHALL be priced at the track's cheapest node for it: raids = ⌈needed ÷ drop rate⌉, energy = raids × energy cost. A track's energy and items SHALL sum its resources; its share is its items over all the plan's needed items. Energy is the page's common unit.

Assumptions:

- Drop rate = expected items per raid (1 when guaranteed).
- Days use daily energy and each node's daily attempt cap.

#### Scenario: Worked example, Adepta Sororitas Extremis

- **GIVEN** the plan still needs 95 Holy Chaplets, and the cheapest Adepta Sororitas Extremis node for it is battle 23, which costs 6 energy and drops one 1 time in 4 (0.25)
- **WHEN** the player opens that event on the Extremis tab
- **THEN** the row reads "Holy Chaplet ×95 · Battle 23", with ⌈95 ÷ 0.25⌉ = 380 raids and 380 × 6 = 2,280 energy, and that energy counts toward the track's total

### Requirement: Campaign Events planner row details

Opening a ranked event SHALL show a line with the needed items, resources, total energy and days, then every needed material, costliest first, with its icon (opening the material's details), name and count, its node ("Battle 4", or "Battle 2B" for a Challenge node), its energy and raids, and a link to each goal that needs it (the goal's edit dialog on the Goals list).

#### Scenario: A Challenge node

- **GIVEN** the cheapest Extremis node for a material is Challenge node 2
- **WHEN** the player opens the event
- **THEN** the material's node reads "Battle 2B"

### Requirement: Campaign Events planner scope and locations

The page toolbar SHALL hold the shared project select in the Find slot (the shared, remembered selection Insights, Dailies and Schedule use; a project narrows the needs to its goals) and the Locations control in the View slot, with Reached (the default each time the page opens) and All, as on Insights. Reached SHALL cover the event nodes reached by event progress, running or not; All every event node. Neither the track tab nor Locations SHALL be remembered across visits.

#### Scenario: Nothing reached

- **GIVEN** no reached Extremis node drops a need of the plan
- **WHEN** the player opens the page with Locations set to Reached
- **THEN** the Extremis tab says no reached Extremis battles drop what the goals need, with "Show all battles" (switching Locations to All) and "Update event progress" (opening My Game › Campaign Events)

#### Scenario: Planning an event that isn't running

- **GIVEN** no campaign event is running
- **WHEN** the player picks Locations: All
- **THEN** every event whose track drops a need is ranked, running or not

### Requirement: Campaign Events planner states

While the plan loads the tab SHALL show skeleton rows. When the goals or the plan fail to load the page SHALL show the Insights load error with Retry. With no project selected and no active goals it SHALL show an empty state with Create goal.

#### Scenario: No active goals

- **GIVEN** the player has no active goals
- **WHEN** they open Plan › Campaign Events
- **THEN** the page asks them to create or resume a goal, with Create goal

### Requirement: Campaign Events planner is reachable from related pages

Plan SHALL list Campaign Events in its navigation after Schedule. Insights' "Best events to farm" card SHALL link to it ("Plan campaign events") in place of the day-by-day plan link, and My Game › Campaign Events SHALL link to it from its toolbar. The page SHALL register a tour: the toolbar, the track tabs and the ranked list.

#### Scenario: From Insights

- **GIVEN** the player is on Plan › Insights
- **WHEN** they pick "Plan campaign events" on "Best events to farm"
- **THEN** Plan › Campaign Events opens
