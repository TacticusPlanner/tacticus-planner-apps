## ADDED Requirements

### Requirement: Safe-first order

Outside the 1-click plan, the token plan SHALL also offer a **Safe first** order: the same planned tokens (after the safest path to the run's milestone), re-sorted inside each run section (the whole plan without a token supply) into three tiers: (0) safe clears: tokens not flagged Maybe within the team's safe depth, or of a team with a manual depth or an estimate without bands; (1) likely clears, past the team's estimated safe depth; (2) tokens flagged Maybe. Plan order SHALL stay within a tier. A token SHALL never move ahead of the planned token that wins the battle before it nor of an earlier planned token on its own battle, so every token keeps its cells and points and each run its tokens and points. Running points and forecast markers SHALL follow the new order. The Points order, the Run forecast, the Missions order and the 1-click plan SHALL stay as they are.

#### Scenario: Likely clear moves to the end of the run

- **WHEN** the worked Uthar example (Five estimated depth 6, safe depth 5) is read in Safe first order
- **THEN** the tokens are Melee → battles 3, 4, 5, 2 and 1, then Five → battle 6 (+191, running 6,136), 1,136 points in all, while the Points order still plays Five's battle 6 fourth

#### Scenario: A safe token waits for the likely clear that opens its battle

- **GIVEN** Strong plays Alpha battle 4 past its safe depth and a second team then adds its objectives on battle 4
- **WHEN** the plan is read in Safe first order
- **THEN** the second team's battle 4 token still follows Strong's, and the run's other safe tokens come before both

#### Scenario: Maybe clear tokens last

- **GIVEN** a token flagged Maybe, a likely clear and a safe clear in the same run
- **WHEN** the plan is read in Safe first order
- **THEN** the order is the safe clear, the likely clear, then the Maybe token

#### Scenario: Each run re-sorts on its own

- **GIVEN** a likely clear in run 2's section and a safe clear in run 3's
- **WHEN** the plan is read in Safe first order
- **THEN** no token moves from one run's section to another

### Requirement: Safe first on the Next token and Up next

In Safe first order the Next token card SHALL show the Safe first order's next token (the same eligibility as the Next token), with the reason "Safe clears first: riskier battles come later this run, for the same run points" when the Points order would show another token, else the Points order's reason, and list the tokens up next in that order. In every order, an Up next row whose battles are past the team's safe depth SHALL carry a "Likely clear" tag, and a row SHALL never fold safe and likely battles together.

#### Scenario: Safe clear before a likely clear worth more

- **GIVEN** Alpha battles 1 to 5 won with Ultramarines, Five (safe depth 5) on battle 6 worth +191 and Melee (manual depth 5) worth +65 on each of battles 1 to 5
- **WHEN** the Next token card is in Safe first order
- **THEN** it shows Melee → Alpha battle 1 with "Safe clears first: riskier battles come later this run, for the same run points", and Five's battle 6 is the order's last token; in Points order it shows Five's battle 6

#### Scenario: Likely clear tag up next

- **WHEN** the worked Uthar example's run tab renders
- **THEN** Five's battle 6 row up next reads "Likely clear" and Melee's rows carry no tag; after picking Safe first it is the last row

## MODIFIED Requirements

### Requirement: Next token card Points / Missions switch

Whenever a Missions order or a Safe first order exists and the card shows a token, the Next token card SHALL offer the same Order switch as the Token plan (Points, Safe first, and Missions while a Missions order exists), sharing its remembered choice. In Missions order the card SHALL show the first token of the Missions order that meets the Next token's eligibility (else its first), with its reason "Finishes the current mission in the fewest battles, for the same run points" and its missions button listing what it adds to each mission it moves ("done" on the one it finishes); with swaps (see Missions order swaps), the team's tiles show the swapped lineup with the swapped-in units ringed, followed by "Swaps for this battle: A → B" and "Still a safe clear, with more progress on the current mission"; then the quick mission inputs for the current run (the next run before run 1 or between runs): its Regular missions, and its Premium missions with Show paid options on, each with the Done and Plan to complete counts, saved like the run inputs drawer (`legendary-event-run-inputs`); then the tokens up next in Missions order, each with its own missions button.

#### Scenario: Missions on the card

- **GIVEN** a Missions order that puts Alpha battle 2 first and the Next token is Alpha battle 3
- **WHEN** the user picks Missions on the Next token card
- **THEN** the card shows Alpha battle 2 with a missions button whose popover marks "Defeat 75 AdMechs" done, the run's mission inputs and five tokens up next, and the Token plan opens in Missions order too

#### Scenario: Swapped lineup on the card

- **GIVEN** the card in Missions order and its token swaps Titus for an Intercessor
- **WHEN** the card renders
- **THEN** the team tiles show the Intercessor in Titus's place, ringed, with "Swaps for this battle: Titus → Intercessor"

#### Scenario: Setting a mission done from the card

- **GIVEN** the card in Missions order during run 2
- **WHEN** the user picks "Defeat 30 Necrons", Uthar's second regular mission, with no mission done
- **THEN** run 2's inputs save with 2 done and Plan to complete at least 2

### Requirement: Missions order

With a missions source and a token supply, the token plan SHALL also offer a **Missions order**: the same planned tokens, reordered inside each run section so that run's current mission (each track's first open tracked mission, then the next in turn) finishes in the fewest tokens, and tokens no run covers keep their place. Any team's token on a battle MAY go first once the battle is open: the lane's first battle, a battle open in sync, or one whose previous battle a token before it wins (in an earlier run or earlier in the order). Each step SHALL weigh every token together with the tokens that open its battle first (the token on each closed earlier battle that moves the missions most), and play the first token of the chain that moves the current missions most per token, a finished mission counting double; ties keep plan order. Tokens SHALL be re-valued in the new order: the first token on a battle earns its defeat-all, kill score and high score, and a cell an earlier token cleared earns nothing again. Running points, supply slots and forecast markers SHALL follow the new order; each run's points SHALL be unchanged. With no tracked open mission telling tokens apart, the order SHALL equal the points order.

The Token plan list, on the event page and on the plan wizard's Runs and tokens step, SHALL offer the Order switch whenever a Missions order or a Safe first order exists: Points, Safe first (see Safe-first order), and Missions while a Missions order exists, remembered per device and shared with the Next token card. In Missions order each run section SHALL list its missions grouped by track (Regular missions, then Premium missions only while premium missions are open under Show paid options), each group headed with how many are done, listing its open missions with the token number that finishes each (or the count reached by the end of the run, or "not reached by this plan"), estimates marked, the untracked missions in one line, and the done missions marked Done; each token row SHALL show the missions it moves with their running counts and a line for each mission it finishes. On the event page's Plan tab, each run section's missions SHALL end with that run's quick mission inputs (the same ones as the Next token card, their lists closed), so missions can be ticked Done there; the plan wizard's Token plan SHALL NOT show them. The quick mission inputs, on the Plan tab and on the Next token card, SHALL start with a line saying missions are not synced from the game and are ticked there by hand.

#### Scenario: Mission battles first

- **GIVEN** a run planning Alpha 1, Alpha 2, Beta 1, Beta 2 in points order, Beta battles holding 40 AdMechs each, and the open mission "Defeat 75 AdMechs"
- **WHEN** the user switches the Token plan to Missions
- **THEN** the run reads Beta 1, Beta 2, Alpha 1, Alpha 2, Beta 2 shows "Mission done", the run summary says "done at token 2", and the run's points are unchanged

#### Scenario: Another team on the same lane first

- **GIVEN** a run planning Beta · Psychic (2 Xenos) then Beta · Physical (4 Xenos) on Beta battles 1 and 2 in points order, and the current mission "Use 20 abilities with Xenos"
- **WHEN** the user switches the Token plan to Missions
- **THEN** the run reads Physical 1, Physical 2, Psychic 1, Psychic 2, Physical 1 earns battle 1's defeat-all, and the run's points are unchanged

#### Scenario: Switch remembered

- **GIVEN** the user chose Missions on the event page
- **WHEN** they open the plan wizard's Runs and tokens step
- **THEN** the Token plan shows the Missions order

#### Scenario: Regular and premium apart

- **GIVEN** Show paid options is on, the run plans premium missions, and the player ticked one regular mission Done
- **WHEN** the run section is shown in Missions order
- **THEN** it shows a Regular missions group headed "1/10 done" with that mission marked Done, and a separate Premium missions group; with Show paid options off only the Regular group shows

#### Scenario: Tick missions from the Plan tab

- **GIVEN** the event page's Plan tab with the Token plan in Missions order and run 2 under way
- **WHEN** the user opens run 2's Regular missions in its missions summary and picks the second mission
- **THEN** the line "Missions aren't synced from the game. Tick them here as you finish them." shows above the inputs, the first two regular missions of run 2 are saved Done like the run inputs drawer, and the summary lists them Done
