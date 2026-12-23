## ADDED Requirements

### Requirement: The Edit goal estimate counts the stock the way the plan does

For a Rank, Upgrade or Machine-of-War Ability goal, the materials of the Edit goal estimate SHALL be the ones the plan gives the goal once the draft is saved: the stock, crafted and base, goes to the Active goals in priority order, so no piece counts for two goals. The draft priority SHALL decide which goals are ahead. A material still to farm SHALL say how many more are in stock but used by goals ranked ahead. Upgrades that goals ranked ahead for the same unit already cover SHALL be left out, and the estimate SHALL say so. A Paused goal SHALL be worked out alone against the whole stock, and the estimate SHALL say so. These notes SHALL show also when nothing is left to farm. While the other goals or the unit catalogs load the estimate SHALL read as loading, and when they can't be loaded, as failed. A Rank goal's estimate SHALL say that its days may change with the energy other goals use and the farming strategy.

An Upgrade goal's material that still has to be farmed SHALL NOT be called already met, however many are owned.

Worked example: 7 Flawless Terran Gems are owned, and Rank goals for Kariyan, Trajann, Aesoth and Atlacoya (in that order, all Adamantine II → III) each need 9. Kariyan's goal shows 2 (9 - 7) and the other three show 9 each, 29 in all, the same as Inventory's 7 / 36, 29 short.

#### Scenario: Two goals need the same material

- **GIVEN** 7 Flawless Terran Gems are owned and Kariyan's goal, ranked ahead of Trajann's, needs 9 of them
- **WHEN** the user opens Edit goal for Trajann's goal, which also needs 9
- **THEN** it lists 9 Flawless Terran Gems, with "7 more in stock, used by goals ranked ahead"

#### Scenario: Changing the priority

- **GIVEN** the dialog is open for Trajann's goal in that order
- **WHEN** the user moves it ahead of Kariyan's
- **THEN** it lists 2 Flawless Terran Gems before anything is saved

#### Scenario: A paused goal

- **WHEN** the user opens Edit goal for a Paused Rank goal
- **THEN** the whole stock counts toward it and the estimate says so, also when the stock covers all of it

## MODIFIED Requirements

### Requirement: The Edit goal dialog contains only editable fields

The Edit goal dialog SHALL show the goal's unit and kind as read-only text (the goal type SHALL NOT be changeable), followed by only these editable fields, in this order: the goal's priority (first, on desktop and mobile), the goal target (for kinds that have one, per `goal-target-editing`), notes, project memberships, and the farming preferences that apply to the goal's kind (rank farming strategy; Unlock/Ascension acquisition sources per `goal-acquisition-source-picker`; farming locations for the remaining kinds; and, for Character Rank, Upgrade, and Machine-of-War Ability goals whose target needs a Mythic upgrade material, the Mythic materials control per `goal-mythic-material-sources`). For a goal with an editable target it SHALL also show a read-only estimate of the resources needed and the estimated days still needed to reach the draft target, refreshed when the draft target, priority, links or farming preferences change. Its materials SHALL be counted as "The Edit goal estimate counts the stock the way the plan does" says. The estimate SHALL run from where the unit is now: the later of the goal's stored start and the unit's synced rank, progression or ability levels, less the upgrades applied on that rank and the goal's share of the owned inventory; without synced data it SHALL run from the stored start. It SHALL NOT show history, dependencies or prerequisites, blockers, progress, or farming guidance. An Unlock goal, which has no editable target, SHALL show no target section and no estimate.

#### Scenario: Rank goal

- **WHEN** the dialog opens for an Active Rank goal whose target needs no Mythic material
- **THEN** it shows the unit and "Rank" read-only, then priority, the target, notes, projects, farming strategy, and the estimate for its target, and no history, dependencies, blockers, progress, or guidance

#### Scenario: Estimate after progress

- **GIVEN** a Rank goal created at Gold I targeting Diamond I, and the synced roster shows the character at Gold II with two upgrades applied
- **WHEN** the Edit goal dialog opens
- **THEN** the range reads Gold II → Diamond I and the estimate leaves out the Gold I upgrades and the two applied ones

#### Scenario: Raising the target updates the estimate

- **GIVEN** the dialog is open for Arjac's Rank goal with a saved target of Gold I
- **WHEN** the user changes the target to Diamond I
- **THEN** the estimate shows the resources and days for the range up to Diamond I

#### Scenario: Goal type is fixed

- **WHEN** the dialog is open
- **THEN** no control changes the goal's kind

#### Scenario: Unlock goal

- **WHEN** the dialog opens for an Unlock goal
- **THEN** it shows no target section and no estimate, and shows priority, notes, projects, and acquisition sources

### Requirement: Edit presents a goal the same way creation does

For a goal of a given kind, the Edit goal dialog SHALL show its target, sources or farming strategy, Mythic materials, notes and estimate with the same controls, labels, validation messages, empty states and preview states as the create dialog uses for that kind. Only the amounts of the estimate differ: creation counts the whole stock toward the new goal, and Edit counts the goal's share of it.

#### Scenario: Same target-reached message

- **GIVEN** Toth's Ascension goal started at Epic two red stars
- **WHEN** the user selects a target at or below that start, in edit or in creation
- **THEN** both dialogs show the same message under the target control

#### Scenario: Same Upgrade quantity message

- **WHEN** the user clears an Upgrade material's quantity, in edit or in creation
- **THEN** both dialogs show the same message on that material's row
