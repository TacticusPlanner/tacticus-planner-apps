## ADDED Requirements

### Requirement: Four steps with a preview before anything is written

The wizard SHALL have four steps in order, each reachable by Next and Back and, once visited, from the desktop stepper: **Target**, **Upgrades**, **Teams**, **Review**. Nothing SHALL be written until Create. Changing an earlier step SHALL recompute later steps and keep the user's edits where they still apply. Leaving the page SHALL NOT ask: the draft is kept (see "The draft survives leaving and reloading"). Next SHALL name the step it opens ("Next: upgrades"). The Upgrades step SHALL link straight to Review, "Use the suggested teams and go to Review", or "Go to Review" once the user has changed a team. Each step's content is defined by its own requirement below.

#### Scenario: Nothing written before Create

- **WHEN** the user goes through every step and leaves from Review without pressing Create
- **THEN** no project, goal, team or run input was written

#### Scenario: Too ambitious warning carries through

- **GIVEN** the user picks Blue star marked Too ambitious
- **WHEN** they move to Teams
- **THEN** the plan summary reads "Blue star looks out of reach: Five stars is the highest step within reach" with a Change target link back to Target

#### Scenario: Unticking an upgrade updates the verdict

- **GIVEN** Unlock needs upgrades and the recommended set brings it to reachable with 450 points spare
- **WHEN** the user unticks a recommendation worth 900 points of ceiling
- **THEN** the line reads "With these upgrades: 450 points short"

#### Scenario: A removed team stays removed

- **GIVEN** the user removed a generated Alpha team on Teams
- **WHEN** they go back to Upgrades, untick one recommendation and return to Teams
- **THEN** that team is still removed and Undo still restores it

#### Scenario: Suggested teams as they are

- **GIVEN** the user is on Upgrades and has not opened Teams
- **WHEN** they press "Use the suggested teams and go to Review"
- **THEN** Review shows the plan with the suggested teams, and Teams is reachable from the stepper

### Requirement: Review shows the forecast and the token plan

Review SHALL hold the run forecast and the token plan as sections closed until opened, with their open state kept apart from the event page's. The forecast SHALL show a run's figures as the event page's tiles do, each once, and sum the finished runs up in one **So far** row (points, chests, shards) above the runs still to play. The leftover-tokens link SHALL open the Teams step on that lane; once Create has run it is plain text.

#### Scenario: Leftover link

- **GIVEN** the open forecast says 40 tokens are left over for Beta
- **WHEN** the user presses that line
- **THEN** the wizard shows the Teams step with Beta selected

#### Scenario: Two finished runs

- **GIVEN** runs 1 and 2 are over and the event stands at 12,530 points
- **WHEN** the user opens the forecast
- **THEN** the forecast shows one So far row with 12,530 points and a block for run 3 only

### Requirement: Choosing when the goals are farmed

Review SHALL ask "When should these goals be farmed?" with two options, each with the date all the plan's goals are ready: **First, before my other goals** and **After my other goals**. The dates SHALL be those of the Goals page for the same order: every Active goal with the new ones, farmed together in priority order. Each SHALL say whether that is in time for the run, during it or after it, the last two as a warning, and how many goals have no date, because something can't be farmed yet or only orbs are missing, in which case the date SHALL be given for the goals with one, not for all. Create SHALL wait until the dates are known; when they can't be worked out, a failed or empty data read included, the options stay without them.

The option picked at first SHALL be First when After leaves the goals late for the run and First does better, else After. **First** SHALL put the plan's goals at the top of the account's order, in the plan's order; **After** SHALL leave the order as it is, the new goals at its end. When both give the same dates and move no other plan, Review SHALL show the one date and no choice. A plan without goals SHALL show nothing here.

#### Scenario: Only orbs are missing

- **GIVEN** the plan's only goal is an ascension with every shard held and 10 Legendary orbs missing
- **WHEN** Review renders
- **THEN** it reads "1 goal has no date: it still needs orbs.", not that nothing is left to farm

#### Scenario: Only First makes the run

- **GIVEN** run 3 starts Jan 17, the plan's goals are done Jan 16 before the other goals and Mar 23 after them
- **WHEN** Review renders
- **THEN** First is picked and reads "All ready by Jan 16, in time for run 3.", and After reads "Ready by Mar 23, after run 3." as a warning

#### Scenario: The Goals page agrees

- **GIVEN** the user created a plan with First, ready by Jan 22
- **WHEN** they open the Goals page
- **THEN** the plan's goals hold the first priorities and the last of them is done on Jan 22

#### Scenario: No other goals

- **GIVEN** the plan's goals are the account's only goals
- **WHEN** Review renders
- **THEN** it says when they are ready and offers no choice

### Requirement: First warns which event plans it moves

First SHALL list every other active project aimed at a Legendary Event run still to come that it delays, being all done later or with fewer goals done before its run: the event's unit, the project's name, its finish date after the player's other goals and with First, and whether it is still ready for its run, with a warning when First makes it late or it was late already; a plan late already that has fewer goals ready SHALL say how many ("1 of 10 goals ready for run 3, instead of 5"), without the finish dates when they are no later. The run's date SHALL read "around" when it is a guess. A plan's paused goals SHALL be left out of its counts, and a goal that only lacks orbs is not ready.

#### Scenario: One plan moves in time, one misses its run

- **GIVEN** First moves "Fabius Bile · 5 stars" from Feb 2 to Feb 27, before its run 2 in May, and "Ûthar · Blue star" from Mar 10 to Apr 4, after its run 3 starts around Mar 29
- **WHEN** Review renders
- **THEN** First reads "This moves 2 other Legendary Event plans:", Fabius Bile "Still ready for run 2", and Ûthar "Misses run 3, around Mar 29" as a warning

### Requirement: Finish screen says what to do next

After Create the wizard SHALL be replaced by a finish screen headed by what was done ("Plan created", "2 goals added to the project" when only existing goals were added, else "Plan saved"), with the counts created and links to today's raids (when the plan has goals), the event page and the project (when there is one). With the goals farmed first it SHALL name the unit to start with; with them farmed after, the date they are all ready. The finish screen SHALL take Review's place in the browser's history; Back from it SHALL open the event page, and nothing of the written draft SHALL be kept.

#### Scenario: Back from the finish screen

- **GIVEN** the finish screen shows
- **WHEN** the user presses the browser's Back
- **THEN** the event page opens, and the wizard starts at Target the next time

#### Scenario: Goals farmed first

- **GIVEN** a plan whose first upgrade is Maladus was created with First
- **WHEN** the finish screen shows
- **THEN** it reads "Its goals come first now. Open today's raids and start with Maladus." and leads with "Open today's raids"

#### Scenario: Teams only

- **GIVEN** the created plan had no goals
- **WHEN** the finish screen shows
- **THEN** it leads with "Open the event page" and has no link to the raids

## MODIFIED Requirements

### Requirement: Creation files goals in a project targeting the event

Review SHALL offer the destination project (`project-event-target`). Create SHALL, in order: create the project when new; add the ticked upgrades' goals that already exist to it; create each unit's goals with one combined goal creation; put the plan's goals before the player's other goals when they are farmed first; remove, update and create the teams through the plan's write queue; save the edited run inputs. A plan with no goal to create or add SHALL create no project, and SHALL save its run and points on the event's own project when that one is chosen. Existing goals deleted since the wizard opened SHALL be left out. Create SHALL wait for the projects to load. A goal SHALL NOT be created when its project was not. Each item SHALL show pending, done or failed, a failed one with its reason. **Retry failed** SHALL resend only failed items and SHALL be available whenever Create is not running. When every item is done, the finish screen SHALL show; a plan with nothing to write SHALL return to Overview instead. Putting existing goals first SHALL count as a write: when the plan creates or adds no goal or team, the button reads "Farm these goals first".

#### Scenario: Existing event project

- **GIVEN** the active project "Uthar run 3" targets Uthar
- **WHEN** Review renders
- **THEN** the destination defaults to "Uthar run 3"

#### Scenario: New project

- **GIVEN** no project targets Uthar and the target is Unlock
- **WHEN** the user presses Create
- **THEN** the project "Uthar · Unlock" is created with the Uthar target before any goal, and every goal is created in it

#### Scenario: Partial failure

- **GIVEN** one unit's goal creation fails with a slot conflict
- **WHEN** creation finishes
- **THEN** that row shows the conflict message and Retry failed is enabled at once

#### Scenario: One goal

- **WHEN** a plan with one goal and two teams is created
- **THEN** the finish screen reads "Plan created" and "1 goal · 2 teams"

#### Scenario: Goals are counted, not units

- **GIVEN** the only ticked upgrade unlocks a unit and ranks it to Gold I, which is an Unlock goal and a Rank goal
- **WHEN** Review renders
- **THEN** the Create button counts 2 goals

#### Scenario: Nothing to file

- **GIVEN** no upgrade is ticked, two teams are new and no project targets the event
- **WHEN** the user presses Create
- **THEN** the two teams are created and no project is

#### Scenario: A goal that already exists

- **GIVEN** a ticked upgrade is covered by an Active goal outside the destination project
- **WHEN** the user presses Create
- **THEN** that goal is added to the project and no second goal is created

#### Scenario: Only the order changes

- **GIVEN** every goal of the plan is in the project already and First is picked
- **WHEN** Review renders
- **THEN** the button reads "Farm these goals first", and pressing it moves them up and shows the finish screen

### Requirement: Wizard layouts

The wizard SHALL NOT repeat the page title: "Plan <event>" heads the desktop stepper, and the step's heading is the first heading of the content. At or above 768px the wizard SHALL show a vertical stepper on the left (the current step in the primary selection style), the step content in the middle, the plan summary as a right rail from 1536px (below that, a line above the content), the target cards in as many columns as the content width fits, and Back / Next in a footer at the bottom of the window, on a step shorter than the window too. Below 768px it SHALL show one progress line ("Step N of 4 · <step name>") with a thin progress bar and no step chips, hide the app's bottom navigation while the wizard is open, and show one sticky bar at the bottom of the screen holding Back, the plan summary (a button that opens it in a sheet) and Next / Create. Lanes on the Teams step are picked with the event page's lane control (an Alpha / Beta / Gamma segmented control) below 1024px. Nothing SHALL scroll horizontally.

#### Scenario: Desktop layout

- **WHEN** the wizard renders at 1280×800
- **THEN** the stepper is on the left, the summary is a line above the content, every target card is visible without scrolling, and Back / Next stay visible while the content scrolls

#### Scenario: Wide desktop layout

- **WHEN** the wizard renders at 1536px or wider
- **THEN** the plan summary is a right rail beside the step content

#### Scenario: Mobile layout

- **WHEN** the wizard renders below 768px
- **THEN** one line reads "Step N of 4 · <step name>" over a progress bar, the app's bottom navigation is hidden, and one bar at the bottom holds Back, the plan summary and Next; nothing scrolls horizontally

#### Scenario: Mobile summary sheet

- **WHEN** the user taps the summary in the bottom bar below 768px
- **THEN** a sheet shows the target, its verdict, the spare or short points, the goals and the team changes, with the Too ambitious warning and Change target when the target is out of reach

### Requirement: Wizard tour and analytics

The wizard SHALL have a page tour on desktop (stepper, run picker, target cards, Assumptions panel, plan summary rail, footer) and on mobile (progress line, run picker, target cards, Assumptions panel, the summary in the bottom bar, the bottom bar), localized in en/de/es/fr. The run picker step SHALL be skipped when the plan plays one run. The finish screen SHALL have its own one-step tour on its buttons. It SHALL report analytics for opening the wizard (with the entry point), an explicit target choice (with the verdict the upgrade search ended on, one of `reachableNow`, `needsUpgrades`, `close` and `tooAmbitious`, or `stillChecking` when the user leaves before it ends), and creating a plan (with the counts of goals created, existing goals added and teams, whether the goals were put first, after the others or there were none, and, when a part failed, which parts and why, each from a fixed list). The wizard's token plan and forecast SHALL NOT report the event page's expand events.

#### Scenario: Tour on mobile

- **WHEN** the tour runs below 768px
- **THEN** every tooltip lies inside the viewport and targets the visible step header, run picker, cards, Assumptions panel, summary strip and bottom bar

#### Scenario: Tour of a one-run plan

- **GIVEN** the plan plays only the event's last run, so the Target step shows no run picker
- **WHEN** the tour runs
- **THEN** it skips the run picker step and counts one step fewer

#### Scenario: Target chosen while the search runs

- **GIVEN** the search is running and Blue star reads as out of reach so far
- **WHEN** the user picks Blue star and the search then brings it within reach
- **THEN** one event is sent, after the search ended, with the verdict it ended on

### Requirement: Review lists every write by name

Review SHALL be headed with its step's name and open with one card: the target with the last playable day of its run, when the dates are announced, and its verdict, whether the plan reaches it, a warning when its points count upgrades that are not all ready when the run starts, what the event page counts until the upgrades are done, then one line each for the goals (how many are new and already planned, and the days until all are ready), the teams (how many in how many lanes, and the tokens they play) and the run (its points). A line with writes behind it SHALL open to their names; one without SHALL say so ("No goals to create"). Teams to remove SHALL be counted on the line itself in destructive styling, and listed by name in it; updates and creations are listed by name. Each unit's goals SHALL show only its current and final rank and stars, and Unlock first for a unit not owned. Ticked upgrades that are already goals SHALL be listed as added to the project. The Create button SHALL carry the counts.

#### Scenario: Named removal and counted Create

- **GIVEN** Replace my teams removes the user's "Melee" and "Psykers" from Alpha and the plan creates 4 goals and 3 teams
- **WHEN** Review renders
- **THEN** the teams line says "Removes 2 teams" and opens to "Remove Melee from Alpha" and "Remove Psykers from Alpha", all in destructive styling, and the button reads "Create 4 goals and 3 teams"

### Requirement: Wizard step is kept in the URL

The current step SHALL be the `?step=` search parameter. Next, Back and the stepper SHALL add history entries, so the browser's Back and Forward move between steps. A step after the furthest visited one SHALL show the furthest visited one instead. The former `runs` step SHALL open Review.

#### Scenario: Browser Back moves one step

- **GIVEN** the user is on Teams after Target and Upgrades
- **WHEN** they press the browser's Back
- **THEN** the wizard shows Upgrades with the draft unchanged

#### Scenario: Refresh keeps the step

- **GIVEN** the user is on `?step=teams`
- **WHEN** they reload the page
- **THEN** the wizard shows Teams with the same draft

### Requirement: Ready dates follow the ticked upgrades

A ticked upgrade's energy, scarcest resource and ready date SHALL be those of the ticked upgrades farmed together in list order, sharing one stock and one day's energy; an unticked one SHALL keep the search's, with every upgrade above it farmed first. The plan's points SHALL use the ticked dates. The step SHALL say that these dates leave out the player's other goals and that Review shows the dates with them.

#### Scenario: Unticking brings the others forward

- **GIVEN** two ticked upgrades, the first ready Dec 24 and the second Dec 26
- **WHEN** the user unticks the first
- **THEN** the second says it is ready on Dec 25

## REMOVED Requirements

### Requirement: Five steps with a preview before anything is written

**Reason**: The token plan and the forecast moved into Review.

**Migration**: "Four steps with a preview before anything is written".

### Requirement: Runs and tokens step shows its content

**Reason**: The step is part of Review now.

**Migration**: "Review shows the forecast and the token plan".
