# quest-event-prep Specification

## Purpose

The Quest tab's rank-up prep list: the single rank-ups that make the synced roster clear more quest battles, with farming time against the quest and a goal shortcut.

## Requirements

### Requirement: The prep list names rank-ups that clear more battles

With a synced roster, the Quest tab SHALL show "Rank-ups that clear more battles" under the readiness card, for the current and for a browsed quest. For each synced unit of an allowed faction other than the featured hero, it SHALL try ranking the unit up (no upgrades applied, no ascension) up to the lower of its rarity's top rank and each tier's cap rank, and list the unit when that makes battles clear that no team clears now. Each unit SHALL be listed once, at the lowest rank that clears as many battles as its highest useful rank, with its current and target rank, the points those clears add, and the battles as links that open them. Rows SHALL be sorted by points, then battles, then fewest ranks; five show until "Show all N". With none, the list SHALL say no single rank-up clears another battle, or that the roster already clears every estimated battle.

#### Scenario: Nubari battle 16

- **GIVEN** battle 16 (Legendary) does not clear and Dante at Gold would clear it at Diamond III
- **THEN** the list shows Dante → Diamond III, "+500 points", "1 more battle: B16"

### Requirement: Each rank-up shows its farming time against the quest

Each row SHALL show the farming days and ready date of its chain farmed on its own, from the Legendary Event wizard's estimator (shared `upgrade-farming` feature), "Ready now" for zero days, and that it cannot be estimated when blocked. When the shown quest has an upcoming run, a chain ready after its start SHALL be flagged "after the quest starts"; while it runs, after its end ("after the quest ends").

#### Scenario: Ready too late

- **GIVEN** the quest starts on Dec 16 and a chain is ready on Jan 8
- **THEN** the row says "About 30 days of farming · ready Jan 8, 2027 · after the quest starts", in the warning colour

### Requirement: A rank-up can be added as a goal

Each row SHALL show "Add goal", which opens the Create goal sheet prefilled with the unit and a Rank goal to the row's rank, or "Open goal" when an in-flight Rank goal of the unit already reaches that rank, opening it in the Edit goal dialog. Either SHALL send `quest_goal_opened` with `source` "prep" and the unit.

#### Scenario: Existing goal

- **GIVEN** an active Rank goal for Dante to Diamond III
- **THEN** Dante's row shows "Open goal"
