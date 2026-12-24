# legendary-event-plan-wizard Specification

## Purpose

Defines the 1-click plan wizard at `/legendary-events/:eventId/plan/edit`: its entry points, four steps previewing everything before it is written, the ordered creation of the project, goals, teams and run inputs, its layouts, data states, tour and analytics.

## Requirements

### Requirement: Plan wizard entry points

For signed-in users on an event that is active or upcoming, the event header row SHALL show the wizard button after the linked projects line, on every tab: a primary **Plan this event** button until the event has a plan, then a secondary **Refine plan** button. An event has a plan when a project targets it and every lane holds at least two stored teams; while either is unknown (loading or failed) it counts as having none. Each lane's Suggest teams dialog SHALL show a **Plan all lanes for a goal** link. Both SHALL open `/legendary-events/:eventId/plan/edit` with step 1's target on the next step (a `?target=` step preselects another). An archived or finished event SHALL show neither.

#### Scenario: Open from Overview

- **WHEN** the user presses Plan this event on Uthar's page
- **THEN** the app navigates to `/legendary-events/votanUthar/plan/edit` at step 1

#### Scenario: Refine an existing plan

- **GIVEN** the project "Fabius Bile · 5 stars" targets Fabius Bile and each lane holds two or more teams
- **WHEN** Fabius Bile's page renders
- **THEN** the header row shows the project and a secondary **Refine plan** button that opens the wizard

#### Scenario: Plan an event without a project

- **GIVEN** no project targets Farsight
- **WHEN** Farsight's page renders
- **THEN** the header row shows "No project for this event" and a primary **Plan this event** button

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

#### Scenario: Only goals that already exist

- **GIVEN** the plan's only write is adding two existing goals to the project
- **WHEN** Review renders
- **THEN** the button reads "Add 2 goals to the project"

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

### Requirement: Run-input edits settle before they are planned

A run-input change on the Target step SHALL update its control at once, and SHALL reach the verdicts and the upgrade search only after 400 ms with no further run-input change.

Assumptions:

- 400 ms covers a burst of stepper clicks yet still feels immediate.

#### Scenario: Several stepper clicks restart the search once

- **GIVEN** Five stars shows "Needs upgrades · 2,100 points short with your roster"
- **WHEN** the user raises Plan to complete for run 3 by four clicks, 150 ms apart
- **THEN** the field shows each new value at once
- **AND** the search restarts once, 400 ms after the fourth click

### Requirement: Verdicts being rechecked keep their last value

While run inputs settle or the search runs again, each step that was not Reachable now SHALL keep its last verdict and points shown, dimmed, with the **Checking** badge, instead of dropping them. While the search runs, one line above the cards SHALL show "Checking upgrades…" over a progress bar; the highest step within reach SHALL take that line's place when it ends, so the cards do not move. A Reachable now step SHALL show **Checking** too once new inputs lower the synced ceiling below its target.

#### Scenario: Last verdict stays visible

- **GIVEN** Five stars shows "Needs upgrades · 2,100 points short with your roster"
- **WHEN** the user changes a run input
- **THEN** Five stars keeps "2,100 points short" dimmed with **Checking** until its verdict settles on the new inputs

### Requirement: Create waits only for the chosen target

Create on the Review step SHALL be enabled as soon as the recommendations the default ticks follow are final (`legendary-event-plan-generation`): the chosen target's, or the next step's when the synced roster already reaches the target, without waiting for the rest of the search, and the Upgrades step SHALL stop saying "Still looking for upgrades…" at that moment. The other steps' verdicts and the "highest step within reach" line SHALL keep **Checking** until the search has ended.

#### Scenario: Create available before the search ends

- **GIVEN** the chosen target is Unlock, and its recommendations are final while the search is still settling Blue star
- **WHEN** the user reaches Review
- **THEN** Create is enabled and pressing it files Unlock's goals
- **AND** the Target step still shows **Checking** for Blue star

#### Scenario: Reachable now needs no search

- **GIVEN** the chosen target is Reachable now with the synced roster and is the highest step on offer
- **WHEN** the wizard opens
- **THEN** the Upgrades step shows "Your roster already reaches the target: no upgrades needed." and Create is enabled on Review without waiting for the search

### Requirement: Target step leads with the choice

The Target step SHALL plan to the end of one run, the **horizon**. Its heading SHALL read "What should <unit> reach by <date>?" with the last playable day of a run whose dates are announced, else "What should <unit> reach by the end of run <N>?", followed, when the plan plays more than one run, by a run picker with one option per plan run showing the run's announced dates or its guess ("maybe ~<month year>", `legendary-event-run-date-estimate`), then, unless the heading names the date, the horizon's end ("Run N ends maybe around <date> (guessed from past runs)", or that its dates are unknown), where the unit stands now, and when the roster was last synced with **Sync now**. The horizon SHALL default to the first run that has not started, because upgrades only count for a run they are ready before; a run in progress is the default only when it is the last one. A run in progress SHALL stay in the picker, its dates led by "Live now". Choosing another SHALL recheck every verdict, reset the default ticks and let the default target move again. The verdicts, recommended upgrades, team swap offers, potential maps, Assumptions summary and the Review verdict ("By the end of run N") SHALL all follow the horizon. Then the Target step SHALL show one card per offered step. Each card SHALL show the step with its star, or the rarity it unlocks or ascends to, its points target, its verdict, a bar of the synced and fully upgraded ceilings against the target, and its price: how many recommended upgrades it takes and the days until the last is ready ("8 upgrades · about 24 days"), "No upgrades needed" when Reachable now, or for a step out of reach that they aren't enough ("8 upgrades aren't enough"). While the search runs, a skeleton SHALL hold the price's line. Run inputs SHALL sit in a collapsed **Assumptions** panel summarised per run through the horizon in its header; the potential maps SHALL sit under **Why this verdict?**.

Assumptions:

- The bar's unit is event points, anchored to the unit's current progression.
- Only a run the user picked is kept for a reload in the same tab; otherwise each wizard visit starts at the default run.

#### Scenario: Card bar for Unlock

- **GIVEN** the Unlock target of 10,000 points, a synced ceiling of 6,136 and a ceiling with every recommended upgrade of 10,450
- **WHEN** the Unlock card renders
- **THEN** the solid segment fills 61% (6,136 ÷ 10,000), the hatched segment fills the rest to 100% (10,450 is capped at the target), and the card reads "Needs upgrades" and "3,864 short · 450 spare with every upgrade" (10,000 − 6,136; 10,450 − 10,000)

#### Scenario: Price of a target

- **GIVEN** Unlock is reached by the first eight recommendations, the last of them ready in 23.4 days
- **WHEN** the search has ended
- **THEN** its card reads "8 upgrades · about 24 days"

#### Scenario: Assumptions summary

- **GIVEN** run 2 with 6 of 8 missions planned and the bundle bought, run 3 with none, and the horizon run 3
- **WHEN** the Target step renders
- **THEN** the Assumptions panel is closed and its header reads "Run 2: 6 of 8 missions · bundle · Run 3: 0 of 8 missions"

#### Scenario: Upcoming event plans its first run

- **GIVEN** Bile is upcoming with only run 1 announced for 8 November 2026
- **WHEN** the Target step renders
- **THEN** the heading reads "What should Fabius Bile reach by Nov 14?", there is no separate end line, and the picker offers Run 1 (Nov 8 – Nov 15), Run 2 (~May 2027 (guess)) and Run 3 (~Oct 2027 (guess))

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

### Requirement: Default target is the highest step within reach

Until the user chooses a target (or `?target=` names one), the chosen target SHALL be the next step while upgrades are explored, then the highest step within reach once they are. The change SHALL happen at most once and SHALL be announced in the plan summary. An explicit choice SHALL never be replaced.

#### Scenario: Default moves to the best step once

- **GIVEN** Unlock is the next step and Five stars turns out to be the highest step within reach
- **WHEN** the search ends without the user having chosen
- **THEN** Five stars becomes selected and the summary says "Five stars is the highest step within reach"

### Requirement: Plan summary on every step

Every step SHALL show a plan summary: the target and its verdict, with "Tight" beside it when the margin is (see tight margins), "Z points spare" or "Z points short", with what the ticked upgrades add, the goals to create ("N goals") and the team changes ("N new teams · M removed"). With upgrades ticked toward the next step, the points SHALL be that step's: "Z points short of <step>", or "Reaches <step> too"; when team changes bring the plan below the target itself, they SHALL be the target's. A Too ambitious target (labelled "Out of reach") SHALL show its warning there with a **Change target** link, in place of a separate banner.

#### Scenario: Summary follows the ticks

- **GIVEN** Unlock (10,000 points) with three ticked recommendations bringing the ceiling to 10,450
- **WHEN** the user unticks the third one (ceiling back to 9,100)
- **THEN** the summary changes from "450 points spare" to "900 points short" and the goals count drops by one

### Requirement: Upgrades step groups by run with quick actions

The step's heading SHALL say the calendar days left before the horizon run, as the page header counts them, when upgrades are listed and the run's announced start is at least a day ahead ("Use the 24 days left"), else "Recommended upgrades". Recommendations SHALL be grouped by the first run that starts after the ready date on their card ("Ready for run N"), in that order. **Just enough**, **All** and **None** SHALL be one segmented control that sets the ticks and shows which of the three they match; after a tick by hand that matches none, no segment is active. For a target already reached, **Just enough** SHALL read "Next step" (see the use the time left requirement). How the list is picked, what its points assume and how its dates work SHALL sit behind a closed "How to read this list". New finds SHALL be auto-ticked until the user ticks by hand; afterwards the step SHALL say how many new suggestions are not ticked, with **Tick them**.

#### Scenario: Manual ticks keep later finds visible

- **GIVEN** the user unticked one recommendation while the search was still running
- **WHEN** two more recommendations are found
- **THEN** they appear unticked and the step reads "2 new suggestions not ticked" with Tick them

### Requirement: Teams step undoes, edits and adds teams

Each removed team SHALL stay listed, struck through, with its own **Undo**; **Restore all** SHALL restore every removed team. **Edit** SHALL open the team editor on the draft team, Depth per run SHALL show as battles cleared out of the lane's battles. Keep / Replace SHALL show the number of the user's teams and of generated teams as a count badge after the label. **Create team** SHALL add a team to the lane. On desktop at or above 1024px the lanes SHALL be listed under each other, each team showing its five units side by side with their names; below that one lane shows at a time, picked with an Alpha / Beta / Gamma segmented control.

#### Scenario: Undo one removal

- **GIVEN** the user removed two Alpha teams
- **WHEN** they press Undo on the first
- **THEN** only that team returns, and the other stays removed

#### Scenario: Edited stored team

- **GIVEN** the user's stored team "Melee" in Alpha
- **WHEN** they edit it to swap one member and reach Review
- **THEN** Review lists "Update Melee in Alpha" and Create sends an update for it, not a removal and a creation

### Requirement: Review lists every write by name

Review SHALL be headed with its step's name and open with one card: the target with the last playable day of its run, when the dates are announced, and its verdict, whether the plan reaches it, a warning when its points count upgrades whose goals have no date, what the event page counts until the upgrades are done, then one line each for the goals (how many are new and already planned, and the days until all are ready), the teams (how many in how many lanes, and the tokens they play) and the run (its points). A line with writes behind it SHALL open to their names; one without SHALL say so ("No goals to create"). Teams to remove SHALL be counted on the line itself in destructive styling, and listed by name in it; updates and creations are listed by name. Each unit's goals SHALL show only its current and final rank and stars, and Unlock first for a unit not owned. Ticked upgrades that are already goals SHALL be listed as added to the project. The Create button SHALL carry the counts.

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

### Requirement: The Upgrades step says why the list stops short

Once the search is over and every recommendation together still leaves the points target out of reach, the Upgrades step SHALL say why below the verdict: the 40-upgrade cap; else how many more units' steps would be ready too late for the horizon run, then how many can't be estimated (each unit counted once); else that no other upgrade adds points by the end of that run. It SHALL say nothing while the search runs or once the target is within reach.

#### Scenario: Later upgrades would be ready too late

- **GIVEN** Mythic is chosen, two recommendations bring the ceiling to 9,000 of 12,600, and every other candidate unit's steps would be ready only after run 3 starts for 5 units
- **WHEN** the search ends
- **THEN** the Upgrades step reads "With these upgrades: 3,600 points short" and "The list stops here: 5 more units' upgrades wouldn't be ready in time for run 3. Ready dates add up, because the goals are farmed one after another."

#### Scenario: Nothing else adds points

- **GIVEN** the target is short with every recommendation and every remaining candidate is ready in time but adds no points
- **WHEN** the search ends
- **THEN** the Upgrades step reads "No other upgrade adds points by the end of run 3."

#### Scenario: Cap reached

- **GIVEN** the target is short with all 40 recommendations
- **WHEN** the search ends
- **THEN** the Upgrades step reads "The list stops at 40 upgrades, the most one plan recommends."

#### Scenario: Target within reach

- **GIVEN** the ceiling with the recommendations reaches the target
- **WHEN** the search ends
- **THEN** the Upgrades step gives no reason for stopping

### Requirement: The Teams step names a team's depth on the synced roster

The Teams step counts each team's depth per plan run on that run's projected roster, which includes the ticked upgrades ready before the run, while the event board and the Teams tab read the synced roster. When the ticked upgrades deepen a team past its synced depth (the depth the user did not set), the team SHALL show one line under its run depths: "N with your roster today: the ticked upgrades add the rest", N being its depth on the synced roster for the first plan run they deepen it on.

#### Scenario: A ticked upgrade deepens a generated team

- **GIVEN** Lysander's 5 stars target with Snotflogga's Diamond III ticked, ready before run 2
- **WHEN** the Teams step shows "Gamma · No Bolter" at 14 of 18 battles
- **THEN** the team says "13 with your roster today: the ticked upgrades add the rest", matching the event board's battle 14 out of reach

#### Scenario: No line without a deeper plan depth

- **WHEN** a team's plan depth equals its synced depth, or the user set its depth
- **THEN** the team shows no such line

### Requirement: Spare and short figures name what they count

The Target step's plain figures count the synced roster with the plan's teams: "N spare" and "N short". Its upgrade figures count every recommended upgrade: "N spare with every upgrade" and "N short with every upgrade". The plan summary's figure counts the ticked upgrades and, while any is ticked, SHALL say what they add to the synced roster together and how many they are: "N points spare · +M from 3 upgrades", "N points short · +M from 3 upgrades". When the target is reachable without any upgrade, the Upgrades step SHALL measure the ticked ones against the next step ("These upgrades take you within N points of Blue star", or "reach Blue star too"); at the highest step it SHALL call what they add an extra cushion: "Extra cushion: +N points".

#### Scenario: Ticked upgrades in the summary

- **GIVEN** the 5 stars card says "394 spare with every upgrade" and only the first of three upgrades is ticked
- **WHEN** the plan summary shows the target
- **THEN** it says "224 points spare · +90 from 1 upgrade"

### Requirement: Plan anyway is offered for a target out of reach

Once the search is over and every recommendation together still leaves the chosen points target out of reach, the Upgrades step SHALL offer Plan anyway. Choosing another target or run, or "Show only upgrades ready in time", SHALL turn it off.

#### Scenario: Offered for a target out of reach

- **GIVEN** Mythic is chosen and every recommendation leaves it 3,600 points short
- **WHEN** the search ends
- **THEN** the Upgrades step offers "Plan anyway" below the reason the list stops

#### Scenario: Not offered within reach

- **GIVEN** the recommendations reach the chosen target
- **WHEN** the search ends
- **THEN** the Upgrades step does not offer Plan anyway

#### Scenario: Back to upgrades ready in time

- **GIVEN** Plan anyway is on
- **WHEN** the player picks "Show only upgrades ready in time" or chooses another target
- **THEN** the step lists the upgrades ready before the run they help again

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

### Requirement: Created goals keep the shard sources the estimate counted

Create SHALL save on each Unlock and Ascension goal the shard sources its farming estimate counted (`legendary-event-plan-generation`): the campaign, plus Onslaught and shop offers where they were counted. When only the campaign was counted, no source SHALL be saved, which means every campaign node.

#### Scenario: Ascension with a saved sector

- **GIVEN** the player saved the Xenos Onslaught sector and ticks a Xenos unit's ascension
- **WHEN** they press Create
- **THEN** the Ascension goal has the campaign and Onslaught selected as sources

### Requirement: The Upgrades step asks for a missing Onslaught sector

The Upgrades step SHALL show a one-line note, with a link to the Onslaught page inside, naming each alliance whose Onslaught sector is not saved while one of its units has an ascension that needs Mythic shards, or regular shards no reachable campaign node drops.

#### Scenario: Shop-only unit without a saved sector

- **GIVEN** the Xenos sector is not saved and a Xenos unit's shards come only from a shop
- **WHEN** the Upgrades step shows
- **THEN** the note reads "Onslaught shards not counted for 1 alliance" and names Xenos when opened

### Requirement: The draft survives leaving and reloading

The whole draft (target, run, ticked upgrades, own upgrades, units left out, run inputs, Plan anyway, team edits, additions and removals, step and visited steps) SHALL be kept for the browser tab until Create succeeds or the user starts over. Opening the wizard again SHALL continue it and say "This is the plan you started earlier" with **Start over**. A link that names another target SHALL plan that target and drop the kept ticks. Later reloads SHALL keep a target chosen since. Each event keeps its own draft. A draft SHALL only be continued by the account that made it, and signing out SHALL delete it. Start over SHALL ask first. A kept edit of a stored team SHALL be dropped when that team was changed elsewhere since.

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

### Requirement: Use the time left

When the synced roster already reaches the chosen target, the default ticks SHALL go toward the next step with a points target above the roster's ceiling: that step's recommendations, or all of them when they leave it short. The chosen target SHALL stay the target of the plan's project. The quick action SHALL read "Next step", the line below the list SHALL name that step, and **None** SHALL leave a plan without upgrades.

#### Scenario: 5 stars is already reached

- **GIVEN** Farsight's roster reaches 5 stars with 495 points spare, Blue star needs 1,255 more, and eight upgrades fit before run 3, adding 994
- **WHEN** the wizard opens
- **THEN** 5 stars stays the target, the eight upgrades are ticked under "Next step", and the plan summary reads "5 stars · Reachable now" and "261 points short of Blue star · +994 from 8 upgrades"

#### Scenario: The highest step is reached

- **GIVEN** the synced roster reaches the highest step on offer
- **WHEN** the Upgrades step shows
- **THEN** nothing is ticked and the quick action reads "Just enough"

### Requirement: Ways to finish a close target

For a chosen target whose verdict is Close (labelled "Almost"), the Target step SHALL list under the cards the ways to finish it, most points first, each with about how many points it adds:

- the regular missions the Assumptions leave out of the runs still to start (never premium ones, which cost money);
- the tokens left over at the end of the horizon run, each tried on a next battle past the teams' estimates, counted at the battle's rough chance of a clear (`legendary-event-clear-estimate`);
- the next battle past the estimate with the most points, in each of the two lanes where it adds the most.

A way that adds nothing SHALL be left out, and the card SHALL say the list is below only when it has an entry.

#### Scenario: Two battles close the gap

- **GIVEN** Blue star is 261 points short with every upgrade, every mission is planned and no token is left over
- **WHEN** the user picks Blue star
- **THEN** "Close the last 261 points to Blue star" lists "Win battle 15 in Alpha, one past the estimate, about +154" and "Win battle 14 in Beta, one past the estimate, about +152"

### Requirement: Tight margins

A reached target's margin SHALL be labelled **Tight**, with "One lost battle can cost you this target.", when it is smaller than the most points the plan loses by the end of the horizon run if one team clears one battle less there, because every depth is an estimate the team clears about half the time. The loss SHALL be measured on the teams the margin comes from: today's for a card that is Reachable now, the ones with every recommended upgrade for a card that needs upgrades, and the ticked upgrades' ones in the plan summary. A battle an earlier run already clears costs nothing.

#### Scenario: One point to spare

- **GIVEN** a target reached with 1 point spare, and a lost battle costs up to 154
- **WHEN** its card renders
- **THEN** it reads "Reachable now" and "Tight"

#### Scenario: Room for a loss

- **GIVEN** a target reached with 495 points spare, and a lost battle costs up to 154
- **WHEN** its card renders
- **THEN** it has no Tight label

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

### Requirement: Own upgrades

**Add an upgrade** on the Upgrades step SHALL open a dialog to pick a unit and a rank above the one it has. Before it is added, the dialog SHALL show the points it adds on top of the player's other own upgrades, when it is ready, its energy, whether it is ready after the run or changes no team, and the top suggestion in the same form (portrait, name, points, rank change, energy and ready date) to compare with. Closing the dialog SHALL return focus to **Add an upgrade**.

#### Scenario: Weaker than the suggestion

- **GIVEN** the top suggestion adds 440 points for 1,200 energy
- **WHEN** the user picks Ragnar to Diamond1, which changes no team
- **THEN** the dialog reads "+0 points" and says so, shows the top suggestion's points, energy and ready date, and still lets the user add it

### Requirement: Own upgrades lead the list

An added upgrade SHALL lead the list, marked "Yours" and ticked, whatever it adds; the suggestions SHALL be searched again on top of it. One that is not ready before the chosen run SHALL be listed last instead, under "Ready after run N starts" with that run's number, and change no other card. Its remove button SHALL take it out again, with its tick. Adding a unit that was left out SHALL bring it back. Create SHALL wait until the added upgrades are timed.

#### Scenario: Suggestions build on it

- **GIVEN** the user added Dante to Diamond1
- **WHEN** the search ends
- **THEN** Dante is first, marked "Yours" and ticked, and the points of the suggestions below count him as upgraded

#### Scenario: Too late for the run

- **GIVEN** the user plans run 2 and added an upgrade that is ready after it starts
- **WHEN** the search ends
- **THEN** it is the last card, under "Ready after run 2 starts", and the suggestions are the same as without it

### Requirement: Leaving a unit out of the suggestions

Each suggested upgrade SHALL have a **Don't suggest <unit>** button that searches again without the unit. Units left out SHALL be listed on the step with their portrait, each with a button that brings it back. They SHALL stay in their teams as they are now.

#### Scenario: Leave a unit out and bring it back

- **GIVEN** the first suggestion upgrades Calgar
- **WHEN** the user presses Don't suggest Calgar on it
- **THEN** no suggestion upgrades Calgar and he is listed as left out; bringing him back suggests him again

### Requirement: Planned ranks on the Teams step

A team member with a ticked upgrade SHALL be shown at its planned rank with a mark, and the team SHALL name these members and ranks in words.

#### Scenario: One member upgraded

- **GIVEN** a ticked upgrade takes Dante from Gold1 to Gold3
- **WHEN** a team with Dante shows on Teams
- **THEN** Dante has the Gold3 icon and a mark, and the team reads "Shown at the planned rank: Dante"

### Requirement: A lane without a team says what is missing

A lane with no team in the plan SHALL say why: how many more owned units that fit it are needed for a team of three, that the strongest ones lose its first battle, that its battles can't be estimated yet, or that teams there would add nothing. It SHALL link to the units of that lane on the event page.

#### Scenario: Too few units

- **GIVEN** the user owns one unit Beta allows
- **WHEN** Beta shows on Teams
- **THEN** it says 2 more units are needed and links to Beta's units

### Requirement: The wizard reopens on the plan just created

After Create, opening the event's wizard again SHALL start from that plan: its target, its run, its upgrades and none ticked beside them, so its teams match the stored ones, and without the suggested teams the user had removed. This SHALL last on this device until a unit in the roster changes, also through Update plan while the wizard is open, or the user starts over. **Just enough** and **Plan anyway** SHALL tick upgrades as for any plan. **Start over** SHALL be offered, and SHALL search as if the plan had not been created.

#### Scenario: Straight after Create

- **GIVEN** the user created a plan with three of the ten suggested upgrades
- **WHEN** they open the wizard again before any sync changed the roster
- **THEN** those three are ticked and no new team is suggested

#### Scenario: Start over from it

- **GIVEN** the wizard opened on the plan just created
- **WHEN** the user presses Start over and confirms
- **THEN** the wizard shows Target with the default target and ticks upgrades from a new search

#### Scenario: After an upgrade in the game

- **GIVEN** a sync has since raised a unit's rank
- **WHEN** they open the wizard
- **THEN** it searches from the roster and the stored teams as for any plan

### Requirement: The wizard follows the raid settings and says what they left out

The wizard's search and ready dates SHALL follow the account's Fewer raids, Raidable only and Raid locations settings (`plan-raid-settings`). The ready dates of ticked upgrades SHALL follow its raid order too, as the Goals page's dates do; the search SHALL estimate the upgrades one after the other whatever the order.

When Raidable only or Raid locations left out at least one unit's upgrade because a material it needs drops only at battles they rule out, the Upgrades step SHALL show a note above the list saying that the planning settings left out upgrades, for how many units (each counted once), and offer a control that opens Planning Settings. A material no reached battle drops SHALL NOT count. The note SHALL NOT show when nothing was left out.

Changing the settings from there SHALL run the search again and keep the player on the Upgrades step.

#### Scenario: A legendary material only the next battle drops

- **GIVEN** Raidable only is on, and upgrades of 2 units need materials whose only reached location is a manual battle
- **WHEN** the search ends
- **THEN** those upgrades are not recommended, and the note says the planning settings left out upgrades for 2 units

#### Scenario: Turning the setting off

- **GIVEN** the note is shown
- **WHEN** the player opens Planning Settings from it and turns Raidable only off
- **THEN** the search runs again with manual battles and the note is gone

#### Scenario: Locked, not left out

- **GIVEN** Raidable only is on and the only upgrade that can't be estimated needs a material no reached battle drops
- **THEN** the note is not shown
