## RENAMED Requirements

- FROM: `### Requirement: Ready dates follow the ticked upgrades`
- TO: `### Requirement: Ready dates follow the Goals page`

## MODIFIED Requirements

### Requirement: Review lists every write by name

Review SHALL be headed with its step's name and open with one card: the target with the last playable day of its run, when the dates are announced, and its verdict, whether the plan reaches it, a warning when its points count upgrades whose goals have no date, what the event page counts until the upgrades are done, then one line each for the goals (how many are new and already planned, and the days until all are ready), the teams (how many in how many lanes, and the tokens they play) and the run (its points). A line with writes behind it SHALL open to their names; one without SHALL say so ("No goals to create"). Teams to remove SHALL be counted on the line itself in destructive styling, and listed by name in it; updates and creations are listed by name. Each unit's goals SHALL show only its current and final rank and stars, and Unlock first for a unit not owned. Ticked upgrades that are already goals SHALL be listed as added to the project. The Create button SHALL carry the counts.

#### Scenario: Named removal and counted Create

- **GIVEN** Replace my teams removes the user's "Melee" and "Psykers" from Alpha and the plan creates 4 goals and 3 teams
- **WHEN** Review renders
- **THEN** the teams line says "Removes 2 teams" and opens to "Remove Melee from Alpha" and "Remove Psykers from Alpha", all in destructive styling, and the button reads "Create 4 goals and 3 teams"

### Requirement: Plan anyway counts every upgrade as done

While Plan anyway is on, the Upgrades step SHALL list upgrades found for the chosen target without dropping any for being ready too late, counting every chosen upgrade as done for every run, until the target, the 40-upgrade cap, or no other upgrade adds points. Teams, the token plan and Create SHALL keep counting each upgrade only from the run it is ready for.

#### Scenario: Planning anyway

- **GIVEN** Plan anyway is offered for Mythic
- **WHEN** the player turns it on
- **THEN** the step lists upgrades that reach Mythic once all done, the ticked ones with the date their goals have on the Goals page

#### Scenario: Teams stay on what is ready in time

- **GIVEN** Plan anyway is on and a ticked upgrade is ready only after run 3 starts
- **WHEN** the player moves to the Teams step
- **THEN** the teams use that unit as it is before the upgrade

### Requirement: Plan anyway says what it counts and when it is ready

While Plan anyway is on, the Upgrades step SHALL say that points count every ticked upgrade as done, group upgrades ready only after the last plan run starts under "Ready after run N starts", read the verdict as "Once these upgrades are done: …", and say when the ticked upgrades are all ready and after how many farming days, or say it only for those with a date when some have none.

#### Scenario: Upgrades ready after the last run

- **GIVEN** Plan anyway is on, run 3 is the last plan run, and two ticked upgrades are ready after it starts
- **WHEN** the step shows the list
- **THEN** they are under "Ready after run 3 starts", the verdict reads "Once these upgrades are done: reachable · N points spare", and a line says "The ticked upgrades are all ready about <date>, after D days of farming."

### Requirement: Ready dates follow the Goals page

A ticked upgrade's ready date, campaign energy and scarcest resource SHALL be those its goal has on the Goals page once the plan is created: every Active goal with the new ones, farmed together in the order Review's choice leaves (First or After, see the choosing when the goals are farmed requirement). The plan's points, teams and token plan SHALL count the upgrade from that date, so one ready after a run starts adds nothing to that run; one with nothing left to farm is ready now, which is too late for a run that has started. When its goal goes further than the upgrade, the goal's date SHALL hold, and a goal whose materials an earlier goal for the same unit already farms SHALL be done with that goal. Upgrades that share one goal SHALL share its date, each with its own energy, and a unit's later upgrade SHALL NOT be ready before its earlier one.

A goal without a date SHALL show why in place of one, that it still needs orbs or that something can't be farmed yet (shards no source supplies included); its points SHALL then count from the upgrades' own estimate, and its upgrades SHALL be listed last under "No date yet". While the dates are worked out a placeholder SHALL stand in for them, and when they can't be, the ticked upgrades SHALL be timed together in list order, sharing one stock and one day's energy, without the other goals, and the step SHALL say that these dates may be too early. An unticked upgrade SHALL keep the search's own estimate, with every upgrade above it farmed first.

The step SHALL say when the dates put the plan's goals before the other ones, or, in the current order of goals, how many ticked upgrades are ready too late for the plan's run (the last one with Plan anyway) that First would have in time, and that Review changes it. It SHALL NOT offer the choice itself. The points the summary says the upgrades add SHALL be measured against the same teams, with the user's changes, without upgrades, and named with the number of upgrades they count: those ready for a run, or every ticked one while Plan anyway is on.

#### Scenario: Unticking brings the others forward

- **GIVEN** two ticked upgrades not planned yet, the first ready Dec 24 and the second Dec 26
- **WHEN** the user unticks the first
- **THEN** the second says it is ready on the date its goal has without the first, no later than Dec 26

#### Scenario: A reopened plan agrees with the Goals page

- **GIVEN** a plan was created and the Goals page has Abaddon's goal done on Dec 26 for 660 energy
- **WHEN** the user opens the wizard again
- **THEN** Abaddon's upgrade reads "660 energy" and "Ready about Dec 26"

#### Scenario: Two goals for one unit

- **GIVEN** Abaddon's goal to Adamantine 1 comes before the one to Diamond 3 and is done on Feb 10, farming every material the nearer one needs
- **WHEN** the upgrade to Diamond 3 is ticked
- **THEN** it reads "Ready about Feb 10", not today

#### Scenario: The current order is too late

- **GIVEN** every ticked upgrade is a goal already, and two of them are done after run 3 starts but before it when farmed first
- **WHEN** the Upgrades step shows
- **THEN** both show their late dates and add no points to run 3, and the step says 2 of these upgrades are ready too late and that Review can farm these goals first

### Requirement: Choosing when the goals are farmed

Review SHALL ask "When should these goals be farmed?" with two options, each with the date all the plan's goals are ready: **First, before my other goals** and **After my other goals**. The dates SHALL be those of the Goals page for the same order: every Active goal with the new ones, farmed together in priority order. Each SHALL say whether that is in time for the run, during it or after it, the last two as a warning with how many of the goals are ready before the run starts, when some are, and how many goals have no date, because something can't be farmed yet or only orbs are missing, in which case the date SHALL be given for the goals with one, not for all. Create SHALL wait until the dates are known; when they can't be worked out, a failed or empty data read included, the options stay without them.

The option picked at first SHALL be First when the plan adds goals, After leaves its goals late for the run and First does better (its last goal less late or, as late, more goals ready before the run starts), else After: a plan whose goals all exist keeps the order they have. **First** SHALL put the plan's goals at the top of the account's order, in the plan's order; **After** SHALL leave the order as it is, the new goals at its end. When both give every one of the plan's goals the same date and move no other plan, Review SHALL show the one date and no choice. A plan without goals SHALL show nothing here.

#### Scenario: Only orbs are missing

- **GIVEN** the plan's only goal is an ascension with every shard held and 10 Legendary orbs missing
- **WHEN** Review renders
- **THEN** it reads "1 goal has no date: it still needs orbs.", not that nothing is left to farm

#### Scenario: Only First makes the run

- **GIVEN** run 3 starts Jan 17, the plan's goals are done Jan 16 before the other goals and Mar 23 after them
- **WHEN** Review renders
- **THEN** First is picked and reads "All ready by Jan 16, in time for run 3.", and After reads "Ready by Mar 23, after run 3." as a warning

#### Scenario: The last goal is late either way

- **GIVEN** a new plan's five goals end Feb 10 both ways, after run 3, with four of them ready before it when farmed first and none after the other goals
- **WHEN** Review renders
- **THEN** First is picked and reads "4 of 5 goals are ready before run 3.", and After is offered

#### Scenario: The Goals page agrees

- **GIVEN** the user created a plan with First, ready by Jan 22
- **WHEN** they open the Goals page
- **THEN** the plan's goals hold the first priorities and the last of them is done on Jan 22

#### Scenario: No other goals

- **GIVEN** the plan's goals are the account's only goals
- **WHEN** Review renders
- **THEN** it says when they are ready and offers no choice

#### Scenario: Every goal exists already

- **GIVEN** the plan's goals were all created earlier, are done after run 3 starts in the current order and before it when farmed first
- **WHEN** Review renders
- **THEN** After is picked, with its date as a warning, and First is offered
