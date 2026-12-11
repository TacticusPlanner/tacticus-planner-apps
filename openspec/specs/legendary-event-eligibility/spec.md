# legendary-event-eligibility Specification

## Purpose

Which units a Legendary Event lane allows, which of its objectives each unit satisfies, how a unit's points per battle, objectives count and remaining points are computed, and how the lane and cross-lane eligibility leaderboards present that on the event page, on desktop and mobile.

## Requirements

### Requirement: A lane's allowed units follow its allowed-units filter

A unit SHALL be allowed on a lane when it passes every filter in the lane's `allowedUnitsFilter`, where a filter `{ kind, target, exclude }` matches a unit as defined in the objective-matching requirement below and `exclude: true` inverts the match. The catalog's served `availableUnitIds` SHALL equal this evaluation; a mismatch is a catalog defect surfaced by a test, not in the UI.

#### Scenario: Alliance exclusion

- **GIVEN** Lysander Alpha has `allowedUnitsFilter: [{ kind: "Alliance", target: "Xenos", exclude: true }]`
- **WHEN** allowed units are computed
- **THEN** every Imperial and Chaos character is allowed and no Xenos character is

#### Scenario: Faction exclusion on top of alliance

- **GIVEN** Farsight Gamma excludes alliance Chaos and faction Orks
- **WHEN** allowed units are computed
- **THEN** Imperial characters and non-Ork Xenos characters are allowed; Chaos and Ork characters are not

### Requirement: Objective matching per filter kind

A unit SHALL satisfy an objective when its filter matches, per `kind`:

| kind                                 | matches when                                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Alliance`                           | the unit's alliance equals `target`                                                                                                                                       |
| `Faction`                            | the unit's faction equals `target`                                                                                                                                        |
| `Trait`                              | the unit's catalog `traits` contains `target`                                                                                                                             |
| `DamageType`                         | the unit's dealt damage types contain `target`: melee type, ranged type when present, active and passive ability damage types, minus the unit's damage-profile exclusions |
| `MinHits`                            | the unit's hits are at least `target`, where hits are `rangedHits` when the unit has a ranged attack, else `meleeHits`                                                    |
| `MaxHits`                            | the unit's hits are at most `target`, same hits definition                                                                                                                |
| `AttackType` with `target: "Ranged"` | the unit has a ranged attack (`rangedHits` is not null)                                                                                                                   |

`exclude: true` inverts the match. An unknown `kind` SHALL match no unit and SHALL be reported by a test over the real catalog, so a new game objective kind fails CI rather than silently emptying an objective.

Damage-profile exclusions (ability damage a unit reduces or reacts to, not damage it deals), ported from V1: `votanChampion` excludes `Psychic` and direct damage (`Direct` / `DirectDamage`); `thousSekhetar` excludes `Psychic`.

#### Scenario: Damage type via melee weapon

- **GIVEN** `votanChampion` has `meleeDamage: "Eviscerate"`, `rangedDamage: "Bolter"`, `activeAbilityDamage: ["DirectDamage", "Physical"]`
- **WHEN** evaluated against Lysander Alpha's Eviscerate objective (`DamageType`, `Eviscerate`, include)
- **THEN** the unit satisfies it

#### Scenario: Damage-profile exclusion removes a false positive

- **GIVEN** the same unit and an objective `{ kind: "DamageType", target: "DirectDamage", exclude: false }`
- **WHEN** evaluated
- **THEN** the unit does not satisfy it

#### Scenario: Excluded trait

- **GIVEN** `astarLysander` has traits `TeleportStrike, TerminatorArmour, Resilient, CrushingStrike`
- **WHEN** evaluated against No Resilient (`Trait`, `Resilient`, exclude)
- **THEN** the unit does not satisfy it; `bloodDante` (no `Resilient`) does

#### Scenario: Hits use the ranged value when a ranged attack exists

- **GIVEN** `votanChampion` has `meleeHits 2`, `rangedHits 2`, and `bloodDante` has `meleeHits 4`, `rangedHits null`
- **WHEN** evaluated against Min 5 hits (`MinHits`, `5`) and Max 2 hits (`MaxHits`, `2`)
- **THEN** `votanChampion` satisfies Max 2 hits and not Min 5 hits; `bloodDante` satisfies neither

#### Scenario: Melee-only objective

- **GIVEN** an objective `{ kind: "AttackType", target: "Ranged", exclude: true }` (labelled Melee)
- **WHEN** evaluated against `bloodDante` (no ranged attack) and `votanChampion` (ranged attack)
- **THEN** Dante satisfies it and the Champion does not

#### Scenario: Unknown kind fails loudly

- **GIVEN** an objective with `kind: "NoSummons"`
- **WHEN** the catalog-wide matching test runs
- **THEN** the test fails naming the unsupported kind, and at runtime the objective matches no unit

### Requirement: Unit potential points and slots per lane

For an allowed unit on a lane, points per battle SHALL equal the lane's `killPoints` plus the `points` of every objective the unit satisfies; the **objectives count** SHALL equal the number of objectives it satisfies (the UI never says "slots"). A unit not allowed on the lane has 0 points and objectives count 0. Points compared across lanes are all "points per battle" and SHALL be labelled as such.

Assumptions:

- `killPoints` is awarded once per battle to any team that clears it, independent of objectives.
- An objective's `points` is per battle and constant across the lane's battles.

#### Scenario: Worked example on Lysander Alpha

- **GIVEN** Lysander Alpha has `killPoints 32` and objectives Eviscerate 75, Suppressive Fire 95, Flying 80, Min 5 hits 85, No Resilient 40, and `bloodDante` (Imperial, traits include Flying, no Resilient, melee Piercing 4 hits, ability damage Melta) is allowed
- **WHEN** potential is computed
- **THEN** Dante satisfies Flying and No Resilient only, so objectives count = 2 and points per battle = 32 + 80 + 40 = 152

#### Scenario: Not allowed unit

- **GIVEN** a Xenos character on Lysander Alpha
- **WHEN** potential is computed
- **THEN** points = 0, objectives count = 0 and the unit is absent from the leaderboard

### Requirement: Eligibility leaderboard section on the event page

The Teams tab SHALL render, under the Event board when exactly one lane is shown, an Eligibility leaderboard section for that lane only. It SHALL list every allowed character with: portrait and localized name; a **trait marker** (the trait's icon with the localized trait name as accessible text) after the name for each of Healer and Mechanic the unit's catalog traits include; owned state (present in the synced `characters` chunk) with the owned unit's rarity and rank, or a "locked" marker; one objective icon per lane objective in the lane's objective order, full-strength when satisfied and muted (reduced opacity, never colour alone) when not, each with accessible text; the unit's points figure (remaining points by default, see the Points: Remaining or All requirement); the objectives count labelled "Objectives"; and the unit's estimated clears on this lane labelled "Clears" (see `legendary-event-clear-estimates`: "~n" for an owned unit, "—" for a locked unit or unknown ownership, a placeholder dash while loading, and absent when estimates are unavailable). Order SHALL be the points figure descending, then objectives count descending, then name ascending, with no user sort control; estimated clears do not affect order. Filters: the Units segmented control (All / Unlocked / In teams, see the In teams requirement), the Points segmented control and the objective multi-select (see its requirement). They sit in a Filters dialog (a bottom sheet on mobile) behind a Filters button whose badge counts the active filters (Units other than All and each selected objective); the dialog ends with Clear filters, which resets those, and Done. Filter and toggle state are shared by the three lanes and the cross-lane leaderboard, persist while on the page and reset on leaving it. The cross-lane leaderboard does not show estimated clears. A lane with no allowed units SHALL show a "no eligible units" body. When the roster chunk is unavailable every unit SHALL render with unknown ownership (no locked marker, rarity, rank or estimate), an inline "roster not synced" note, and "Only unlocked" disabled.

#### Scenario: Default order

- **GIVEN** on an untouched Lysander Alpha, unit A has 152 points per battle and 2 objectives, unit B has 152 and 3, unit C has 207 and 2
- **WHEN** the leaderboard renders
- **THEN** the order is C (3,726 remaining), B (2,736), A (2,736), and there is no sort control

#### Scenario: Owned versus locked

- **GIVEN** the synced `characters` chunk contains `bloodDante` at rank Diamond1, progression Legendary 5 stars, and does not contain `astarLysander`
- **WHEN** the leaderboard renders
- **THEN** Dante's row shows Legendary rarity and the Diamond I rank badge, and Lysander's row shows the locked marker without rarity or rank

#### Scenario: Objective icons as indicators

- **GIVEN** Dante satisfies Flying and No Resilient on Lysander Alpha
- **WHEN** his row renders
- **THEN** the Flying and No Resilient icons render at full strength with "met" accessible text, and the Eviscerate, Suppressive Fire and Min 5 hits icons render muted with "not met" accessible text; no check or minus glyphs render

#### Scenario: Trait markers

- **GIVEN** a listed unit whose catalog traits include Healer, and Dante whose traits include neither Healer nor Mechanic
- **WHEN** their rows render on a lane or cross-lane leaderboard
- **THEN** the Healer icon follows the first unit's name with the accessible text "Healer", and no trait marker follows Dante's name

#### Scenario: Estimated clears on a row

- **GIVEN** `ultraTigurius` owned with an estimated 6 clears on Uthar Alpha and `ultraCalgar` not owned
- **WHEN** the Alpha leaderboard renders
- **THEN** Tigurius's row shows "Clears ~6" and Calgar's row shows "Clears —"

#### Scenario: Units: Unlocked

- **WHEN** the user picks Units: Unlocked
- **THEN** rows with the locked marker are removed from every lane and the cross-lane leaderboard, and the choice stays while switching tabs until the user leaves the page

#### Scenario: Roster unavailable

- **GIVEN** the `characters` chunk read failed
- **WHEN** the leaderboard renders
- **THEN** rows show no ownership, rarity, rank or estimate, the "roster not synced" note is shown and Units: Unlocked is disabled

#### Scenario: Desktop leaderboard

- **WHEN** the leaderboard renders at or above 768px
- **THEN** the lane is a table with columns unit, rarity, rank, one column per objective headed by its icon, points, Objectives, Clears; headers are not sortable; no horizontal page scroll

#### Scenario: Mobile leaderboard

- **WHEN** the leaderboard renders below 768px
- **THEN** each unit is a row card: portrait, name, rarity and rank badges, the row of objective icons, the points figure and "Objectives: N · Clears: ~n"; the filter and toggle controls sit in one compact bar above the list

### Requirement: Remaining points per unit on a lane

For an allowed unit on a lane, **remaining points** SHALL equal, summed over every battle of the lane, the scores of the objectives the unit satisfies that are not yet cleared in that battle according to the synced progress, where defeat-all counts as an objective the unit satisfies with score `killPoints`. Deduction is per objective per battle: a battle with some objectives cleared deducts only those. Without a synced entry for the event (or a null lane) nothing is cleared, so remaining points equal points per battle × the battle count. Remaining points are a client calculation and are never stored.

Assumptions:

- An objective cleared once in a battle cannot be scored again in that battle by any unit.
- The lane has the same objective scores in every battle (as the points-per-battle requirement assumes).

#### Scenario: Worked example, untouched lane

- **GIVEN** Dante has 152 points per battle on Lysander Alpha (32 defeat-all + 80 Flying + 40 No Resilient), 18 battles and no synced entry
- **WHEN** remaining points are computed
- **THEN** they are 152 × 18 = 2,736

#### Scenario: Worked example, five battles fully cleared

- **GIVEN** the same unit and battles 1–5 have every objective cleared
- **WHEN** remaining points are computed
- **THEN** they are 152 × 13 = 1,976

#### Scenario: Worked example, partially cleared battle

- **GIVEN** the same unit and only battle 1 has `objectivesCleared: [0, 3]` (defeat-all and Flying, catalog index 2)
- **WHEN** remaining points are computed
- **THEN** battle 1 contributes 40 (No Resilient only) and the lane total is 40 + 152 × 17 = 2,624

### Requirement: Points: Remaining or All

The leaderboard controls SHALL include a labelled **Points** segmented control, **Remaining** (default) or **All**, with the same words as the Master Table. On Remaining, every points figure on the leaderboards is the unit's remaining points, labelled "remaining"; on All, it is points per battle, labelled "per battle". The order follows the shown figure.

#### Scenario: Default shows remaining points

- **WHEN** the leaderboard renders for a user who has cleared five Alpha battles fully
- **THEN** Dante's Alpha figure reads "1,976 remaining"

#### Scenario: Toggle off shows points per battle

- **WHEN** the user picks Points: All
- **THEN** Dante's Alpha figure reads "152 per battle" and the lists re-order by points per battle

#### Scenario: Progress unavailable

- **GIVEN** the `lre-progress` read rejected
- **WHEN** Points is Remaining
- **THEN** figures are remaining points computed as if nothing were cleared, and the controls show an inline "synced progress unavailable" note

### Requirement: Objective multi-select filter

The leaderboard controls SHALL include an objective filter listing the current lane's objectives (icon and label) as multi-select chips in the lane's objective order; on the cross-lane leaderboard the chips SHALL be grouped per lane under Alpha, Beta and Gamma headings in that order, each group listing that lane's objectives, so an objective shared by two lanes appears in each lane's group. When synced progress is available every chip's label SHALL be followed by "cleared / battles" for that lane's objective (the number of the lane's battles whose synced progress has the objective cleared, of the lane's battle count; 0 for a lane with no synced record); when the progress read failed the chips carry no count. A chip's selection is the objective's filter identity, so selecting a shared objective in one group selects it in every group. A unit stays listed only when it satisfies every selected objective (on the cross-lane leaderboard, on at least one lane for each selected objective). A selection that matches no unit SHALL show a "no unit satisfies these objectives" body with a clear-filter action.

#### Scenario: Two objectives selected

- **GIVEN** Lysander Alpha and the user selects Flying and No Resilient
- **WHEN** the leaderboard renders
- **THEN** Dante is listed and a unit that satisfies only Flying is not

#### Scenario: Empty result

- **WHEN** the user selects Eviscerate and Min 5 hits and no allowed unit satisfies both
- **THEN** the body reads "no unit satisfies these objectives" with a clear action that empties the selection

#### Scenario: Grouped cross-lane chips with counts

- **GIVEN** Lysander's cross-lane leaderboard with synced progress where Alpha clears Flying in 11 of 18 battles and Beta clears Flying in 3 of 18
- **WHEN** the controls render
- **THEN** the chips sit under Alpha, Beta and Gamma headings; the Alpha Flying chip reads "Flying 11 / 18" and the Beta Flying chip "Flying 3 / 18"; selecting either marks both pressed and keeps only units satisfying Flying

#### Scenario: Lane tab chips

- **GIVEN** the Alpha tab with synced progress
- **WHEN** the controls render
- **THEN** the chips are one unlabeled row of Alpha's five objectives, each with its "cleared / 18" count

#### Scenario: Progress unavailable

- **GIVEN** the `lre-progress` read rejected
- **WHEN** the controls render
- **THEN** the chips show labels without counts and the "synced progress unavailable" note is shown

### Requirement: Cross-lane eligibility leaderboard on Teams

The Teams tab SHALL render, under the Event board when two or three lanes are shown, a cross-lane Eligibility leaderboard over the page's shown lanes (the page's one lane control picks them; the leaderboard has no lane picker of its own) and one row per character allowed on at least one of its lanes, showing portrait, name, trait markers and the row's actions menu right after the name, a **Progression** column (the owned unit's rarity icon, star icon and star count, as the collection's roster view shows it), a **Rank** column (the rank icon on a background in the rank's colour, as on team tiles), and one cell per lane (Alpha, Beta, Gamma) carrying the lane's objective icons as met / muted indicators in the lane's objective order (the row of icons shows at a glance which restrictions the unit fits), each with a tooltip and accessible text naming the objective and whether the unit meets it, above the lane's points figure following the Points choice; a lane that does not allow the unit shows "—" and no indicators. The table head is one grouped row plus one subheader row: Unit, Progression and Rank span both rows, the points figure's name spans the lane columns, and the lanes sit in the subheader row. Rows are ordered by the sum of the lanes' figures descending, then name; pressing the Progression, Rank or a lane heading SHALL sort by it descending, again ascending, and a third time return to that order, with ties and locked units (no value) kept in that order, last; a sort on a lane that is then hidden returns to the default order. The row's accessible text names each lane's figure. Filters and toggles are the shared ones; like the collection page, they sit in a panel behind a **Filters** button that counts the active filters (selected objectives, Units other than All, Goals Preview) and opens at first when any is active.

#### Scenario: Cross-lane row

- **GIVEN** Dante has 2,736 remaining on Alpha, 1,200 on Beta and is not allowed on Gamma
- **WHEN** the Teams tab renders with every lane shown
- **THEN** his row shows 2,736, 1,200 and "—" under Alpha, Beta, Gamma, and he sorts by 3,936

#### Scenario: Cross-lane objective indicators

- **GIVEN** Dante satisfies Flying and No Resilient on Alpha, Flying on Beta, and is not allowed on Gamma
- **WHEN** the Teams tab renders with every lane shown
- **THEN** his Alpha cell shows Flying and No Resilient at full strength and Alpha's other objectives muted, his Beta cell shows Flying at full strength and Beta's others muted, and his Gamma cell shows "—" with no indicators

#### Scenario: Desktop cross-lane leaderboard

- **WHEN** the Teams tab renders with every lane shown at or above 768px
- **THEN** it is a table with unit, progression, rank, Alpha, Beta, Gamma columns under a two-row head, each lane cell stacking the objective indicators over the figure, and the fourth and fifth indicators never clip at 1440px

#### Scenario: Lanes follow the page's lane control

- **GIVEN** the user switches Beta off on the Teams tab
- **WHEN** the cross-lane leaderboard renders
- **THEN** it shows Alpha and Gamma cells only, with no lane picker of its own

#### Scenario: Mobile cross-lane leaderboard

- **WHEN** the Teams tab renders with every lane shown below 768px
- **THEN** each unit is a row card with one line per lane beneath the name: the lane label, its indicators and its figure

### Requirement: Leaderboard rows have an actions menu with Create goal

Every row of a lane leaderboard and of the cross-lane leaderboard SHALL have an actions menu opened from a three-dots button, on both forms. Its accessible name SHALL include the unit's localized name ("Actions for Tigurius"). Its first item, **Create goal**, SHALL open the shell's goal-creation sheet (see `goal-creation-entry-points`) as follows:

- a locked unit opens with the unit selected and goal type Unlock;
- an owned unit, or a unit whose ownership is unknown because the roster could not be read, opens with the unit selected and no goal type chosen.

Opening the menu SHALL NOT change the row's order, filters or the Goals Preview switch. The menu SHALL show the same items whatever the Goals Preview switch says, because ownership for Create goal is read from the synced roster.

#### Scenario: Create goal for an owned unit

- **GIVEN** Tigurius is owned
- **WHEN** the user opens his row's actions menu on the Alpha leaderboard and chooses Create goal
- **THEN** the goal-creation sheet opens with Tigurius selected and no goal type chosen

#### Scenario: Create goal for a locked unit

- **GIVEN** Certus is not owned and Goals Preview is on with an Active Unlock goal previewing him as owned
- **WHEN** the user chooses Create goal from his row's actions menu on the cross-lane leaderboard
- **THEN** the sheet opens with Certus selected and goal type Unlock

#### Scenario: Desktop menu

- **WHEN** a lane leaderboard renders at or above 768px
- **THEN** each table row ends with a three-dots button in a narrow trailing column whose header's accessible name is "Actions", and the table keeps no horizontal page scroll; the cross-lane leaderboard's rows carry it right after the unit's name instead

#### Scenario: Mobile menu

- **WHEN** a lane leaderboard renders below 768px
- **THEN** each row card has a three-dots button in its top-right corner (right after the unit's name on the cross-lane leaderboard) with a touch target of at least 44px, and opening it does not navigate or expand the card

### Requirement: In teams leaderboard filter

The leaderboards' shared filters SHALL include a labelled **Units** segmented control, the same as the Master Table's: **All** (default), **Unlocked** (only owned units) and **In teams**. On In teams, a lane leaderboard SHALL list only the units that lane's teams in the player's plan use, as a member or as the reserve, and the cross-lane leaderboard SHALL list only the units the teams of the lanes its own lane selector shows use. An incomplete team (fewer than three members) SHALL NOT count, as in the Master Table's In teams. The switch SHALL combine with the other filters, share their state across the three lanes and the cross-lane leaderboard (persisting while on the page, reset on leaving it) and count as one active filter on the **Filters** button. While the plan is unavailable (signed out, loading or failed) the switch SHALL be disabled and filter nothing. When the switch leaves no rows the leaderboard SHALL show "Your teams here have no units yet." instead of the no-unlocked or no-match body.

#### Scenario: Lane leaderboard

- **GIVEN** the Alpha teams use `bloodDante` and `ultraCalgar` (one as the reserve), and a Beta team uses `ultraTigurius`
- **WHEN** the user picks Units: In teams on the Alpha leaderboard
- **THEN** only Dante and Calgar are listed, whether owned or locked

#### Scenario: Cross-lane leaderboard follows its lane selector

- **GIVEN** only a Beta team uses `bloodDante`
- **WHEN** the user picks Units: In teams on the cross-lane leaderboard, then unchecks Beta in its lane selector
- **THEN** Dante is the only row and the Filters button shows 1 active filter, then no row is listed and the body reads "Your teams here have no units yet."

#### Scenario: Plan unavailable

- **WHEN** a signed-out visitor opens the leaderboard's Filters panel
- **THEN** Units: In teams is disabled

### Requirement: Copy a leaderboard as CSV

The lane and cross-lane leaderboards' controls SHALL end with a **Copy as CSV** button (on mobile, an icon button with that name as its tooltip) that copies the rows as shown, in their shown order (after the search, the filters, the Points choice and, on the cross-lane table, the header sort), to the clipboard as CSV with a header row and no byte-order mark, then shows a toast saying the leaderboard was copied, or that it couldn't be. The button SHALL be disabled while the leaderboard shows no row (loading, failed, or an empty body). Cells follow the data export's CSV quoting and formula-guard rules.

#### Scenario: Nothing to copy

- **WHEN** the search matches no unit
- **THEN** Copy as CSV is disabled

### Requirement: Leaderboard CSV columns

Every copied row SHALL start with the unit's localized name, its progression ("Legendary 5★") and its rank ("Diamond I"); a locked unit's rank reads "Locked" with a blank progression, and both are blank while ownership is unknown. A lane leaderboard's CSV SHALL then have one true/false column per lane objective headed by its label in the lane's objective order, the shown points figure ("Remaining" or "Per battle"), the objectives count, and the estimated clears depth ("Clears") when that column is shown. The cross-lane CSV SHALL then have the shown figure per shown lane ("Alpha (Remaining)", blank where the lane disallows the unit), their total, and the objectives the unit meets on each shown lane, joined with "; ".

#### Scenario: Copying a lane leaderboard

- **GIVEN** Lysander Alpha's leaderboard with Dante owned at Legendary 5★ and Diamond I, five Alpha battles cleared, and the search "dante"
- **WHEN** the user presses Copy as CSV
- **THEN** the clipboard holds a header row "Unit,Progression,Rank,", the five Alpha objective labels, "Remaining,Objectives", and one row for Dante ending in "1976,2" (152 per battle × 13 uncleared battles, 2 objectives met), and a toast says the leaderboard was copied

#### Scenario: Copy follows the cross-lane sort

- **GIVEN** the cross-lane table sorted by Progression, with an Epic 2★ unit above Dante at Rare 4★
- **WHEN** the user presses Copy as CSV
- **THEN** the copied rows list the Epic unit first, then Dante, each with its Alpha, Beta and Gamma figures, the total and the met objectives per lane

### Requirement: Leaderboards explain how they are ranked

The lane leaderboard's and the cross-lane leaderboard's headings SHALL carry an "i" info button ("How the leaderboard is ranked") saying how the rows are ordered (a lane's: by the points still to earn in the lane, Remaining or Per battle, then the objectives met, then name; cross-lane: by the points summed over the shown lanes, then name) and that most points doesn't mean the best unit to invest in: points only count the objectives a unit meets, not how strong it is or how far it can clear.

#### Scenario: Rank info on a phone

- **WHEN** the user taps the "i" by the Leaderboards heading
- **THEN** a popover explains the ranking and says most points doesn't mean the best unit to invest in
