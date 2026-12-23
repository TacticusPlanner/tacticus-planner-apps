## ADDED Requirements

### Requirement: The draft survives leaving and reloading

The whole draft (target, run, ticked upgrades, run inputs, Plan anyway, team edits, additions and removals, step and visited steps) SHALL be kept for the browser tab until Create succeeds or the user starts over. Opening the wizard again SHALL continue it and say "This is the plan you started earlier" with **Start over**. A link that names another target SHALL plan that target and drop the kept ticks. Later reloads SHALL keep a target chosen since. Each event keeps its own draft. A draft SHALL only be continued by the account that made it, and signing out SHALL delete it. Start over SHALL ask first. A kept edit of a stored team SHALL be dropped when that team was changed elsewhere since.

#### Scenario: Leave and come back

- **GIVEN** the user picked Blue star, removed a team and is on Teams
- **WHEN** they open the event page and then the wizard again
- **THEN** no prompt appeared, and the wizard shows Teams with Blue star chosen and that team still removed

#### Scenario: Start over

- **GIVEN** a restored draft
- **WHEN** the user presses Start over and confirms
- **THEN** the wizard shows Target with the default target and no edits

#### Scenario: Another event's wizard

- **GIVEN** a draft for Farsight with two upgrades ticked
- **WHEN** the user opens the Uthar wizard and then the Farsight one again
- **THEN** the Farsight draft is unchanged

#### Scenario: Team changed on the event page

- **GIVEN** the draft edits the members of "Melee"
- **WHEN** the user renames "Melee" on the event page and opens the wizard again
- **THEN** the wizard shows the stored "Melee" and Create does not write it

#### Scenario: Coming back after a partly failed Create

- **GIVEN** Create saved an added team and one goal failed
- **WHEN** the user leaves and opens the wizard again
- **THEN** that team is listed once

### Requirement: A newer sync offers to update the plan

When a sync that ends while the wizard is open changes the roster or the event progress, the wizard SHALL say that a newer roster is available with **Update plan**. Until it is pressed the plan SHALL keep the roster it started from. Pressing it SHALL plan again on the new data and keep the draft.

#### Scenario: Sync after an upgrade in game

- **GIVEN** the wizard is open and the player ranks a unit up in the game
- **WHEN** they press Sync now and the sync ends
- **THEN** the figures stay as they were until they press Update plan, then every verdict is checked against the new roster

## MODIFIED Requirements

### Requirement: Five steps with a preview before anything is written

The wizard SHALL have five steps in order, each reachable by Next and Back and, once visited, from the desktop stepper: **Target**, **Upgrades**, **Teams**, **Runs and tokens**, **Review and create**. Nothing SHALL be written until Create. Changing an earlier step SHALL recompute later steps and keep the user's edits where they still apply. Leaving the page SHALL NOT ask: the draft is kept (see "The draft survives leaving and reloading"). Each step's content is defined by its own requirement below.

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

### Requirement: Creation files goals in a project targeting the event

Review SHALL offer the destination project (`project-event-target`). Create SHALL, in order: create the project when new; add the ticked upgrades' goals that already exist to it; create each unit's goals with one combined goal creation; remove, update and create the teams through the plan's write queue; save the edited run inputs. A plan with no goal to create or add SHALL create no project, and SHALL save its run and points on the event's own project when that one is chosen. Existing goals deleted since the wizard opened SHALL be left out. Create SHALL wait for the projects to load. A goal SHALL NOT be created when its project was not. Each item SHALL show pending, done or failed, a failed one with its reason. **Retry failed** SHALL resend only failed items and SHALL be available whenever Create is not running. When every item is done, the app SHALL return to Overview with a pluralised toast linking to the project.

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
- **THEN** the toast reads "Plan created: 1 goal, 2 teams"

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

#### Scenario: Only goals that already exist

- **GIVEN** the plan's only write is adding two existing goals to the project
- **WHEN** Review renders
- **THEN** the button reads "Add 2 goals to the project"

### Requirement: Wizard data states are distinct

While the reads load, the page SHALL say it is loading the plan. Until a first sync has finished, the page SHALL NOT plan, even when the roster is already stored: it SHALL say it waits for the roster while a sync runs, and otherwise that the roster isn't synced yet, with a sync button. Signed out, it SHALL ask the user to sign in; on an archived event it SHALL say there is nothing left to plan. When the event unit has no step left to reach, or the event has no reward ladder, it SHALL say which, with a link back to the event. When clear estimates are unavailable, it SHALL name the missing data with a link back. A failed catalog or progress read SHALL show Retry.

#### Scenario: Nothing left to reach

- **GIVEN** the user's Uthar is fully ascended
- **WHEN** the wizard opens
- **THEN** the page says Uthar has no step left to reach in this event and links back to the event, with no stepper or footer

#### Scenario: Estimates unavailable

- **GIVEN** the `unit-power` dataset failed to load
- **WHEN** the wizard opens
- **THEN** the page says "This plan needs clear estimates", names unit power as missing, and links back to the event

#### Scenario: Opened during the first sync

- **GIVEN** the user just signed in on a new browser and the first sync is running
- **WHEN** the wizard opens
- **THEN** it reads "Waiting for your roster to sync" and plans once the sync has stored both the roster and the event progress

#### Scenario: The first sync failed halfway

- **GIVEN** the first sync stored the roster and failed before the event progress
- **WHEN** the wizard opens
- **THEN** it reads "Your roster isn't synced yet" with a sync button, and shows no plan that starts from 0 points

### Requirement: Wizard tour and analytics

The wizard SHALL have a page tour on desktop (stepper, run picker, target cards, Assumptions panel, plan summary rail, footer) and on mobile (progress line, run picker, target cards, Assumptions panel, the summary in the bottom bar, the bottom bar), localized in en/de/es/fr. The run picker step SHALL be skipped when the plan plays one run. It SHALL report analytics for opening the wizard (with the entry point), an explicit target choice (with the verdict the upgrade search ended on, or `stillChecking` when the user leaves before it ends), and creating a plan (with the counts of goals created, existing goals added and teams, and, when a part failed, which parts and why, each from a fixed list). The wizard's token plan and forecast SHALL NOT report the event page's expand events.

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

### Requirement: Verdicts being rechecked keep their last value

While run inputs settle or the search runs again, each step that was not Reachable now SHALL keep its last verdict and points shown, dimmed, with the **Checking** badge, instead of dropping them. While the search runs, one line above the cards SHALL show "Checking upgrades…" over a progress bar; the highest step within reach SHALL take that line's place when it ends, so the cards do not move. A Reachable now step SHALL show **Checking** too once new inputs lower the synced ceiling below its target.

#### Scenario: Last verdict stays visible

- **GIVEN** Five stars shows "Needs upgrades · 2,100 points short with your roster"
- **WHEN** the user changes a run input
- **THEN** Five stars keeps "2,100 points short" dimmed with **Checking** until its verdict settles on the new inputs

### Requirement: Target step leads with the choice

The Target step SHALL plan to the end of one run, the **horizon**. Its heading SHALL read "What should <unit> reach by the end of run <N>?", followed, when the plan plays more than one run, by a run picker with one option per plan run showing the run's announced dates or its guess ("maybe ~<month year>", `legendary-event-run-date-estimate`), then the horizon's end ("Run N ends <date>", "Run N ends maybe around <date> (guessed from past runs)", or that its dates are unknown), where the unit stands now, and when the roster was last synced with **Sync now**. The horizon SHALL default to the first run that has not started, because upgrades only count for a run they are ready before; a run in progress is the default only when it is the last one. A run in progress SHALL stay in the picker, its dates led by "Live now". Choosing another SHALL recheck every verdict, reset the default ticks and let the default target move again. The verdicts, recommended upgrades, team swap offers, potential maps, Assumptions summary and the Review verdict ("By the end of run N") SHALL all follow the horizon. Then the Target step SHALL show one card per offered step. Each card SHALL show the step, points target, verdict, and a bar of the synced and fully upgraded ceilings against the target. Run inputs SHALL sit in a collapsed **Assumptions** panel summarised per run through the horizon in its header; the potential maps SHALL sit under **Why this verdict?**.

Assumptions:

- The bar's unit is event points, anchored to the unit's current progression.
- Only a run the user picked is kept for a reload in the same tab; otherwise each wizard visit starts at the default run.

#### Scenario: Card bar for Unlock

- **GIVEN** the Unlock target of 10,000 points, a synced ceiling of 6,136 and a ceiling with every recommended upgrade of 10,450
- **WHEN** the Unlock card renders
- **THEN** the solid segment fills 61% (6,136 ÷ 10,000), the hatched segment fills the rest to 100% (10,450 is capped at the target), and the card reads "Needs upgrades · 3,864 points short with your roster · +450 spare with upgrades" (10,000 − 6,136; 10,450 − 10,000)

#### Scenario: Assumptions summary

- **GIVEN** run 2 with 6 of 8 missions planned and the bundle bought, run 3 with none, and the horizon run 3
- **WHEN** the Target step renders
- **THEN** the Assumptions panel is closed and its header reads "Run 2: 6 of 8 missions · bundle · Run 3: 0 of 8 missions"

#### Scenario: Upcoming event plans its first run

- **GIVEN** Bile is upcoming with only run 1 announced for 8 November 2026
- **WHEN** the Target step renders
- **THEN** the heading reads "What should Fabius Bile reach by the end of run 1?", the end line reads "Run 1 ends Nov 15, 2026", and the picker offers Run 1 (Nov 8 – Nov 15), Run 2 (~May 2027 (guess)) and Run 3 (~Oct 2027 (guess))

#### Scenario: A live run is not the default

- **GIVEN** Lysander's run 2 is live (Dec 13 – Dec 20) and run 3 is guessed for July 2027
- **WHEN** the Target step renders
- **THEN** Run 3 is checked, the heading reads "What should Lysander reach by the end of run 3?", and Run 2 reads "Live now · Dec 13 – Dec 20"

#### Scenario: The last run is live

- **GIVEN** run 3 is live
- **WHEN** the Target step renders
- **THEN** the plan is for run 3 and there is no run picker

#### Scenario: Choosing a later run

- **GIVEN** the horizon is run 1
- **WHEN** the user picks Run 2
- **THEN** the heading reads "… by the end of run 2?", the end line reads "Run 2 ends maybe around May 9, 2027 (guessed from past runs)", and every verdict is rechecked against run 2's ending points

#### Scenario: Choosing a run with the keyboard

- **GIVEN** the horizon is run 2 and the picker offers Run 2 and Run 3
- **WHEN** the user tabs into the picker and presses the right arrow key
- **THEN** the picker is one tab stop on the checked run, Run 3 becomes checked and focused, and the verdicts are rechecked against run 3

### Requirement: Runs and tokens step shows its content

The token plan and the run forecast SHALL open expanded in the wizard, with their open state kept apart from the event page's. The forecast SHALL sum the finished runs up in one **So far** row (points, chests, shards) above the runs still to play. The leftover-tokens link SHALL open the Teams step on that lane.

#### Scenario: Leftover link

- **GIVEN** the forecast says 40 tokens are left over for Beta
- **WHEN** the user presses that line
- **THEN** the wizard shows the Teams step with Beta selected

#### Scenario: Two finished runs

- **GIVEN** runs 1 and 2 are over and the event stands at 12,530 points
- **WHEN** the step opens
- **THEN** the forecast shows one So far row with 12,530 points and a block for run 3 only

### Requirement: Spare and short figures name what they count

The Target step's "with your roster" figures count the synced roster with the plan's teams: "N points spare with your roster and the plan's teams" and "N points short with your roster and the plan's teams". Its upgrade figures count every recommended upgrade: "+N spare with every recommended upgrade" and "N points short with every recommended upgrade". The plan summary's spare counts the ticked upgrades and SHALL say so while any is ticked: "+N spare with the ticked upgrades" (else "+N spare"). When the target is reachable without any upgrade, the Upgrades step SHALL call what the ticked ones add an extra cushion: "Extra cushion: +N points".

#### Scenario: Ticked upgrades in the summary

- **GIVEN** the 5 stars card says "+394 spare with every recommended upgrade" and only the first of three upgrades is ticked
- **WHEN** the plan summary shows the target
- **THEN** it says "+224 spare with the ticked upgrades"

### Requirement: Review lists every write by name

Review SHALL have a heading and three cards, Goals, Teams and Run inputs, each saying "Nothing to change" when empty. Team removals SHALL be listed by name in destructive styling, and updates and creations by name. Each unit's goals SHALL show only its current and final rank and stars, and Unlock first for a unit not owned. Ticked upgrades that are already goals SHALL be listed as added to the project. The Create button SHALL carry the counts.

#### Scenario: Named removal and counted Create

- **GIVEN** Replace my teams removes the user's "Melee" and "Psykers" from Alpha and the plan creates 4 goals and 3 teams
- **WHEN** Review renders
- **THEN** it lists "Remove Melee from Alpha" and "Remove Psykers from Alpha" in destructive styling, and the button reads "Create 4 goals and 3 teams"

### Requirement: Wizard step is kept in the URL

The current step SHALL be the `?step=` search parameter. Next, Back and the stepper SHALL add history entries, so the browser's Back and Forward move between steps. A step after the furthest visited one SHALL show the furthest visited one instead.

#### Scenario: Browser Back moves one step

- **GIVEN** the user is on Teams after Target and Upgrades
- **WHEN** they press the browser's Back
- **THEN** the wizard shows Upgrades with the draft unchanged

#### Scenario: Refresh keeps the step

- **GIVEN** the user is on `?step=teams`
- **WHEN** they reload the page
- **THEN** the wizard shows Teams with the same draft
