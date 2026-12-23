## ADDED Requirements

### Requirement: Upgrade cards name the objectives they help

Each upgrade card SHALL show, by lane, the icons of the objectives whose deepest team reaches a further battle by the end of the horizon run with the upgrade than without it, with the upgrades above it done. Pressing or hovering the icons SHALL name the objectives under each lane without ticking the card. The card SHALL say where most of its points come from: the objective with the largest points per battle times battles gained ("Most from Beta · Max 2 hits: battle 11 to 13", or "Most from Beta · Max 2 hits: up to battle 13" when no team played it). When no objective reaches further, it SHALL show the objectives of the teams the unit plays in and leave that line out. An objective already cleared in every battle it now reaches SHALL be left out, and only battles where it is not cleared SHALL count toward the largest gain.

#### Scenario: Two lanes helped

- **GIVEN** an upgrade takes Alpha's Piercing from battle 8 to 9 and Beta's Max 2 hits from battle 11 to 13, and Max 2 hits is worth the most
- **WHEN** its card shows
- **THEN** it has Piercing's icon under Alpha and Max 2 hits' under Beta, and reads "Most from Beta · Max 2 hits: battle 11 to 13"

#### Scenario: Another team already goes deeper

- **GIVEN** the upgraded unit's team covers Ranged up to battle 9 after the upgrade, and another team already plays Ranged up to battle 12
- **WHEN** its card shows
- **THEN** Ranged is not listed as helped

### Requirement: Ready dates follow the ticked upgrades

A ticked upgrade's energy, scarcest resource and ready date SHALL be those of the ticked upgrades farmed together in list order, sharing one stock and one day's energy; an unticked one SHALL keep the search's, with every upgrade above it farmed first. The plan's points SHALL use the ticked dates. An upgrade of a unit SHALL NOT be ready before the unit's earlier one, nor be farmable when that one is not, and SHALL use the shards the earlier one left. The points the summary says the upgrades add SHALL be measured against the same teams, with the user's changes, without upgrades; while Plan anyway is on they SHALL count every ticked upgrade as done.

#### Scenario: Unticking brings the others forward

- **GIVEN** two ticked upgrades, the first ready Dec 24 and the second Dec 26
- **WHEN** the user unticks the first
- **THEN** the second says it is ready on Dec 25

## MODIFIED Requirements

### Requirement: Upgrades step rows read as the rank reached

Each recommendation SHALL be a card that ticks anywhere it is pressed, with the unit's portrait in its rarity ring (greyed while not owned), its name and the points it adds. It SHALL show the rank now and the rank it reaches as icons with names ("Diamond I → Diamond III"; the rank reached alone for a unit not owned), or Unlock for Unlock alone, then say what comes first when it applies ("Ascends to <progression> first", "Unlocks first", "Unlocks and ascends to <progression> first"). The rank now SHALL be the one the unit's earlier recommendation reaches, else its synced rank. The card SHALL then show the campaign energy it takes ("310 energy"; "Your stock covers it", or "No campaign energy" when only shops or Onslaught farm it), its ready date ("Ready about Dec 9") and the resource most of that energy goes to with how many are missing.

The points SHALL be the gain the search found with every upgrade above it done, and SHALL NOT change with the ticks.

#### Scenario: A row says what comes before the rank

- **GIVEN** a recommendation ranks an Epic Gold1 unit to Gold3 in 12 farming days, ready 19 December
- **WHEN** the Upgrades step shows it
- **THEN** the card reads "Gold I → Gold III", "Ascends to Legendary Red Three Stars first" and "Ready about Dec 19"

#### Scenario: Points stay when ticks change

- **GIVEN** the first card adds 105 points and the second 170
- **WHEN** the user unticks the first one
- **THEN** the second card still says +170 points, and the plan summary's total drops

### Requirement: Upgrades step groups by run with quick actions

Recommendations SHALL be grouped by the first run that starts after the ready date on their card ("Ready for run N"), in that order. **Just enough**, **All** and **None** SHALL be one segmented control that sets the ticks and shows which of the three they match; after a tick by hand that matches none, no segment is active. How the list is picked, what its points assume and how its dates work SHALL sit behind a closed "How to read this list". New finds SHALL be auto-ticked until the user ticks by hand; afterwards the step SHALL say how many new suggestions are not ticked, with **Tick them**.

#### Scenario: Manual ticks keep later finds visible

- **GIVEN** the user unticked one recommendation while the search was still running
- **WHEN** two more recommendations are found
- **THEN** they appear unticked and the step reads "2 new suggestions not ticked" with Tick them

### Requirement: Spare and short figures name what they count

The Target step's "with your roster" figures count the synced roster with the plan's teams: "N points spare with your roster and the plan's teams" and "N points short with your roster and the plan's teams". Its upgrade figures count every recommended upgrade: "+N spare with every recommended upgrade" and "N points short with every recommended upgrade". The plan summary's figure counts the ticked upgrades and, while any is ticked, SHALL say what they add to the synced roster together and how many they are: "N points spare · +M from 3 upgrades", "N points short · +M from 3 upgrades". When the target is reachable without any upgrade, the Upgrades step SHALL call what the ticked ones add an extra cushion: "Extra cushion: +N points".

#### Scenario: Ticked upgrades in the summary

- **GIVEN** the 5 stars card says "+394 spare with every recommended upgrade" and only the first of three upgrades is ticked
- **WHEN** the plan summary shows the target
- **THEN** it says "224 points spare · +90 from 1 upgrade"

### Requirement: Plan summary on every step

Every step SHALL show a plan summary: the target and its verdict, "Z points spare" or "Z points short", with what the ticked upgrades add, the goals to create ("N goals") and the team changes ("N new teams · M removed"). A Too ambitious target SHALL show its warning there with a **Change target** link, in place of a separate banner.

#### Scenario: Summary follows the ticks

- **GIVEN** Unlock (10,000 points) with three ticked recommendations bringing the ceiling to 10,450
- **WHEN** the user unticks the third one (ceiling back to 9,100)
- **THEN** the summary changes from "450 points spare" to "900 points short" and the goals count drops by one
