## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Upgrades step groups by run with quick actions

The step's heading SHALL say the calendar days left before the horizon run, as the page header counts them, when upgrades are listed and the run's announced start is at least a day ahead ("Use the 24 days left"), else "Recommended upgrades". Recommendations SHALL be grouped by the first run that starts after the ready date on their card ("Ready for run N"), in that order. **Just enough**, **All** and **None** SHALL be one segmented control that sets the ticks and shows which of the three they match; after a tick by hand that matches none, no segment is active. For a target already reached, **Just enough** SHALL read "Next step" (see the use the time left requirement). How the list is picked, what its points assume and how its dates work SHALL sit behind a closed "How to read this list". New finds SHALL be auto-ticked until the user ticks by hand; afterwards the step SHALL say how many new suggestions are not ticked, with **Tick them**.

#### Scenario: Manual ticks keep later finds visible

- **GIVEN** the user unticked one recommendation while the search was still running
- **WHEN** two more recommendations are found
- **THEN** they appear unticked and the step reads "2 new suggestions not ticked" with Tick them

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

### Requirement: Plan summary on every step

Every step SHALL show a plan summary: the target and its verdict, with "Tight" beside it when the margin is (see tight margins), "Z points spare" or "Z points short", with what the ticked upgrades add, the goals to create ("N goals") and the team changes ("N new teams · M removed"). With upgrades ticked toward the next step, the points SHALL be that step's: "Z points short of <step>", or "Reaches <step> too"; when team changes bring the plan below the target itself, they SHALL be the target's. A Too ambitious target (labelled "Out of reach") SHALL show its warning there with a **Change target** link, in place of a separate banner.

#### Scenario: Summary follows the ticks

- **GIVEN** Unlock (10,000 points) with three ticked recommendations bringing the ceiling to 10,450
- **WHEN** the user unticks the third one (ceiling back to 9,100)
- **THEN** the summary changes from "450 points spare" to "900 points short" and the goals count drops by one

### Requirement: Spare and short figures name what they count

The Target step's plain figures count the synced roster with the plan's teams: "N spare" and "N short". Its upgrade figures count every recommended upgrade: "N spare with every upgrade" and "N short with every upgrade". The plan summary's figure counts the ticked upgrades and, while any is ticked, SHALL say what they add to the synced roster together and how many they are: "N points spare · +M from 3 upgrades", "N points short · +M from 3 upgrades". When the target is reachable without any upgrade, the Upgrades step SHALL measure the ticked ones against the next step ("These upgrades take you within N points of Blue star", or "reach Blue star too"); at the highest step it SHALL call what they add an extra cushion: "Extra cushion: +N points".

#### Scenario: Ticked upgrades in the summary

- **GIVEN** the 5 stars card says "394 spare with every upgrade" and only the first of three upgrades is ticked
- **WHEN** the plan summary shows the target
- **THEN** it says "224 points spare · +90 from 1 upgrade"

### Requirement: Wizard tour and analytics

The wizard SHALL have a page tour on desktop (stepper, run picker, target cards, Assumptions panel, plan summary rail, footer) and on mobile (progress line, run picker, target cards, Assumptions panel, the summary in the bottom bar, the bottom bar), localized in en/de/es/fr. The run picker step SHALL be skipped when the plan plays one run. It SHALL report analytics for opening the wizard (with the entry point), an explicit target choice (with the verdict the upgrade search ended on, one of `reachableNow`, `needsUpgrades`, `close` and `tooAmbitious`, or `stillChecking` when the user leaves before it ends), and creating a plan (with the counts of goals created, existing goals added and teams, and, when a part failed, which parts and why, each from a fixed list). The wizard's token plan and forecast SHALL NOT report the event page's expand events.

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
