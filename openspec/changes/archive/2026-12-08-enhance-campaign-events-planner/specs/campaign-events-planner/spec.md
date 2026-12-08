## MODIFIED Requirements

### Requirement: Campaign Events planner ranks every event per track

Plan › Campaign Events SHALL rank campaign events, running or not, on three tabs, each labelled with its event count: **Whole event** (open by default), **Extremis** and **Standard**. Challenge nodes SHALL count toward their track. A row SHALL appear only when it drops a still-needed item of the plan. Rows SHALL rank by needed items only events drop, most first, then by share of the needed items, largest first, then by energy per item, least first.

#### Scenario: Ranking by share

- **GIVEN** neither Extremis track drops an event-only need, and Adepta Sororitas Extremis drops 29% of the plan's needed items and Blood Angels Extremis 25%
- **WHEN** the player opens the Extremis tab
- **THEN** Adepta Sororitas is ranked first, each row showing "<share> of needs" and its total energy

#### Scenario: Event-only items rank first

- **GIVEN** Admech Standard drops 4 needed items that regular campaigns also drop, and Tyranids Standard drops 1 needed item no regular campaign drops
- **WHEN** the player opens the Standard tab
- **THEN** Tyranids is ranked first, its row counting "1 event-only item"

### Requirement: Campaign Events planner row details

Opening a ranked event SHALL show a line with the needed items, resources, total energy and days, then every needed material, event-only first and then costliest first, with its icon (opening the material's details), name and count, its node ("Battle 4", "Battle 2B" for a Challenge node, "Extremis · Battle 2B" on Whole event), its energy and raids, and a link to each goal that needs it (its edit dialog on the Goals list).

#### Scenario: A Challenge node

- **GIVEN** the cheapest Extremis node for a material is Challenge node 2
- **WHEN** the player opens the event on the Extremis tab
- **THEN** the material's node reads "Battle 2B"

#### Scenario: Whole event picks the cheaper track

- **GIVEN** an event's Standard and Extremis tracks both drop a needed material, Extremis more cheaply
- **WHEN** the player opens the event on Whole event
- **THEN** the material is priced at the Extremis node and its node reads "Extremis · Battle <n>"

## REMOVED Requirements

### Requirement: Campaign Events planner scope and locations

**Reason**: The Locations control is replaced by locked battles shown inline (see "Campaign Events planner scope and locked battles").

**Migration**: None; the page always counts every battle and badges the ones not reached.

## ADDED Requirements

### Requirement: Campaign Events planner flags event-only materials

A needed material that no regular campaign node drops SHALL show "Only in events", and a row SHALL count its event-only items.

#### Scenario: A material only events drop

- **GIVEN** a needed material drops only on campaign event nodes
- **WHEN** the player opens an event that drops it
- **THEN** the material shows "Only in events" and the row counts it among its event-only items

### Requirement: Campaign Events planner scope and locked battles

The page toolbar SHALL hold the shared project select in the Find slot (the remembered selection Insights, Dailies and Schedule share; a project narrows the needs to its goals). Every event node SHALL count, running or not. A material whose node the player hasn't reached by event progress SHALL show "Not reached", its row SHALL count its not-reached items, and the tab SHALL link "Update event progress" to My Game › Campaign Events.

#### Scenario: A battle not reached

- **GIVEN** the cheapest node for a needed material is a battle the player hasn't reached
- **WHEN** the player opens the event
- **THEN** the material shows "Not reached", and "Update event progress" opens My Game › Campaign Events

### Requirement: Campaign Events planner schedule

Under the toolbar the page SHALL show, from the events calendar, the campaign event running now and when it ends, and when the next one starts; a projected date SHALL read "about <date>". When synced live progress names the running event, the line SHALL name it and its rows SHALL show "Running now". With neither a running nor a next event the line SHALL not show.

#### Scenario: An event is running

- **GIVEN** the calendar has a campaign event until Dec 15 and a projected one from Jan 28, and live progress says Tyranids is running
- **WHEN** the player opens the page
- **THEN** the line reads "Tyranids is running until Dec 15 · Next event starts about Jan 28", and Tyranids' rows show "Running now"
