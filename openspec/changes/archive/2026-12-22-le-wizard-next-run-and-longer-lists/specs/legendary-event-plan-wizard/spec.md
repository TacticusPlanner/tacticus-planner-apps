## MODIFIED Requirements

### Requirement: Target step leads with the choice

The Target step SHALL plan to the end of one run, the **horizon**. Its heading SHALL read "What should <unit> reach by the end of run <N>?", followed, when the plan plays more than one run, by a run picker with one option per plan run showing the run's announced dates or its guess ("maybe ~<month year>", `legendary-event-run-date-estimate`), then the horizon's end ("Run N ends <date>", "Run N ends maybe around <date> (guessed from past runs)", or that its dates are unknown). The horizon SHALL default to the first run that has not started, because upgrades only count for a run they are ready before; a run in progress is the default only when it is the last one. A run in progress SHALL stay in the picker, its dates led by "Live now". Choosing another SHALL recheck every verdict, reset the default ticks and let the default target move again. The verdicts, recommended upgrades, team swap offers, potential maps, Assumptions summary and the Review verdict ("By the end of run N") SHALL all follow the horizon. Then the Target step SHALL show one card per offered step. Each card SHALL show the step, points target, verdict, and a bar of the synced and fully upgraded ceilings against the target. Run inputs SHALL sit in a collapsed **Assumptions** panel summarised per run through the horizon in its header; the potential maps SHALL sit under **Why this verdict?**.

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

### Requirement: Plan anyway counts every upgrade as done

While Plan anyway is on, the Upgrades step SHALL list upgrades found for the chosen target without dropping any for being ready too late, counting every chosen upgrade as done for every run, until the target, the 40-upgrade cap, or no other upgrade adds points. Ready dates SHALL still queue one after another. Teams, the token plan and Create SHALL keep counting each upgrade only from the run it is ready for.

#### Scenario: Planning anyway

- **GIVEN** Plan anyway is offered for Mythic
- **WHEN** the player turns it on
- **THEN** the step lists upgrades that reach Mythic once all done, with ready dates that add up in list order

#### Scenario: Teams stay on what is ready in time

- **GIVEN** Plan anyway is on and a ticked upgrade is ready only after run 3 starts
- **WHEN** the player moves to the Teams step
- **THEN** the teams use that unit as it is before the upgrade
