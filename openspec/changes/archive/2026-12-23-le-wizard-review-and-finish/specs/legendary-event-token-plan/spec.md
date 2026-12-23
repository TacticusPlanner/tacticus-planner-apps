## MODIFIED Requirements

### Requirement: Missions order

With a missions source and a token supply, the token plan SHALL also offer a **Missions order**: the same planned tokens, reordered inside each run section so that run's current mission (each track's first open tracked mission, then the next in turn) finishes in the fewest tokens, and tokens no run covers keep their place. Any team's token on a battle MAY go first once the battle is open: the lane's first battle, a battle open in sync, or one whose previous battle a token before it wins (in an earlier run or earlier in the order). Each step SHALL weigh every token together with the tokens that open its battle first (the token on each closed earlier battle that moves the missions most), and play the first token of the chain that moves the current missions most per token, a finished mission counting double; ties keep plan order. Tokens SHALL be re-valued in the new order: the first token on a battle earns its defeat-all, kill score and high score, and a cell an earlier token cleared earns nothing again. Running points, supply slots and forecast markers SHALL follow the new order; each run's points SHALL be unchanged. With no tracked open mission telling tokens apart, the order SHALL equal the points order.

The Token plan list, on the event page and on the plan wizard's Review step, SHALL offer the Order switch whenever a Missions order or a Safe first order exists: Points, Safe first (see Safe-first order), and Missions while a Missions order exists, remembered per device and shared with the Next token card. In Missions order each run section SHALL list its missions grouped by track (Regular missions, then Premium missions only while premium missions are open under Show paid options), each group headed with how many are done, listing its open missions with the token number that finishes each (or the count reached by the end of the run, or "not reached by this plan"), estimates marked, the untracked missions in one line, and the done missions marked Done; each token row SHALL show the missions it moves with their running counts and a line for each mission it finishes. On the event page's Plan tab, each run section's missions SHALL end with that run's quick mission inputs (the same ones as the Next token card, their lists closed), so missions can be ticked Done there; the plan wizard's Token plan SHALL NOT show them. The quick mission inputs, on the Plan tab and on the Next token card, SHALL start with a line saying missions are not synced from the game and are ticked there by hand.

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
- **WHEN** they open the token plan on the plan wizard's Review step
- **THEN** the Token plan shows the Missions order

#### Scenario: Regular and premium apart

- **GIVEN** Show paid options is on, the run plans premium missions, and the player ticked one regular mission Done
- **WHEN** the run section is shown in Missions order
- **THEN** it shows a Regular missions group headed "1/10 done" with that mission marked Done, and a separate Premium missions group; with Show paid options off only the Regular group shows

#### Scenario: Tick missions from the Plan tab

- **GIVEN** the event page's Plan tab with the Token plan in Missions order and run 2 under way
- **WHEN** the user opens run 2's Regular missions in its missions summary and picks the second mission
- **THEN** the line "Missions aren't synced from the game. Tick them here as you finish them." shows above the inputs, the first two regular missions of run 2 are saved Done like the run inputs drawer, and the summary lists them Done
