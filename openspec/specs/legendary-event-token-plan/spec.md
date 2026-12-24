# legendary-event-token-plan Specification

## Purpose

Defines how the planner orders the tokens a Legendary Event still rewards (which team, lane and battle, and what each earns) from synced progress, the plan's teams and depths and its Maybe clear / Stop here marks; how many tokens a full clear of a battle takes; and how the Next token card and the token plan list show the result on the event page.

## Requirements

### Requirement: Token plan from synced progress, teams, depths and marks

The planner SHALL compute one ordered token plan per event, client side and never persisted, as follows.

- **Cells.** Each battle `b` of a lane has six cells: defeat-all (id 0) and the lane's five objectives (id `index + 1`), cleared or not from the synced progress exactly as the progress grid reads them, a **kill score** from the synced `encounterPoints` and a **high score** from the synced `highScore` (each 0 without an encounter and at most `battlesPoints[b]`). A lane with no synced record starts with nothing cleared.
- **Team reach.** A team reaches battle `b` (0-based) when its **depth** for the current run is greater than `b`. The depth is the team's stored depth for the current run (`currentLegendaryEventRun`) when one exists, else its Stage 5 clear estimate, else none; a team with no depth or depth 0 plans nothing. Only a team's non-reserve members and its stored covered objectives count; the reserve never does.
- **Availability.** Battle `b` of a lane is available when it is the lane's first battle or battle `b − 1` has defeat-all cleared, counting cells cleared earlier in the plan.
- **Token value.** A token of team `T` on an available, reachable battle `b` clears every cell of `b` that is not cleared, not marked Stop here, and is either defeat-all or an objective `T` covers. It is worth: (`battlesPoints[b]` − the battle's kill score, not below 0) + (`battlesPoints[b]` − the battle's high score, not below 0), only when the token clears defeat-all or defeat-all is already cleared; plus `defeatAll[b]` when it clears defeat-all; plus the catalog score of each objective it clears. A token that does not clear defeat-all and whose battle's defeat-all is not already cleared is worth 0 (objectives only count on a won battle). A battle whose defeat-all is marked Stop here is never played, so later battles of that lane stay unavailable unless sync already shows defeat-all cleared there.
- **Choice per lane.** The lane's best token is the highest-value token over its available, not-complete battles from the first battle not complete upwards and its teams in their lane order; on equal value the earlier battle wins, then the **stronger team**: the team whose depth for the run reaches further past the battle, then the team covering fewer objectives (a team covering more objectives only ties where its extra objectives are already cleared or marked Stop here, so it still wins every battle where they score), then the earlier team.
- **Choice across lanes.** The next token is the lanes' best token with the most points; on equal points, the one that continues the previous token's team on the next battle of the same lane; then the earlier lane (Alpha, Beta, Gamma).
- **Plan.** Apply the chosen token (its cells become cleared, the battle's kill score and high score become `battlesPoints[b]` when it clears defeat-all) and repeat until no token is worth more than 0. Each planned token records its lane, battle, team, cleared cell ids, points, running points (synced `currentPoints` + the plan's points so far), and is **flagged Maybe** when any cell it clears is marked Maybe clear.
- Only marks in effect count (`legendary-event-synced-progress`).

All figures are event points. The plan is anchored to the account's current synced progress and its teams' current depths, never to a goal target. It SHALL be recomputed whenever the synced progress, the roster, the plan (teams, depths, marks) or the clear estimates change.

Assumptions:

- A battle is won by clearing defeat-all; a won battle awards its full kill score and its full high score (each `battlesPoints[b]`), and bonus objectives only count on a won battle.
- Both `battlesPoints[b]` awards are counted, matching earned points and the maximum model (see `legendary-event-synced-progress`).
- A team that reaches battle `b` wins it in one token and satisfies every objective it covers there.
- Battles of a lane unlock in order: battle `b` can be played once battle `b − 1` has been won.
- Progress carries across the three runs, so one plan covers the rest of the event.

#### Scenario: Worked example on Uthar Alpha

- **GIVEN** `votanUthar` Alpha (`battlesPoints` 29, 31, 35, 39, 41, 43, 45…; `defeatAll` 30 each; objectives Ultramarines 75 (index 0), Resilient 95, Max 2 Hits 50, Melee 65 (index 3), Piercing 90), synced `currentPoints` 5,000, Alpha `encounters[0] = { objectivesCleared: [0, 1], highScore: 29, encounterPoints: 29 }` and `encounters[1] = { objectivesCleared: [0], highScore: 31, encounterPoints: 31 }`, no other encounters, no marks, no teams on Beta or Gamma
- **AND** two Alpha teams in this order: **Five** (`ultraCalgar`, `ultraTigurius`, `ultraTitus`, `ultraApothecary`, `ultraEliminatorSgt`, covering Ultramarines, Stage 5 estimated depth 6, no stored depth) and **Melee** (`ultraCalgar`, `ultraTitus`, `ultraApothecary`, covering Ultramarines and Melee, stored depth 5 for the current run)
- **WHEN** the plan is computed
- **THEN** the first candidates are battle 1: Melee +65 (Melee only; the kill score and high score are already full); battle 2: Five +75, Melee +75 + 65 = 140; battle 3 (available because battle 2's defeat-all is cleared): Five 35 + 35 + 30 + 75 = 175, Melee 35 + 35 + 30 + 75 + 65 = 240; battle 4 is not available yet
- **AND** the plan is: 1) Melee → battle 3, +240, running 5,240; 2) Melee → battle 4, 39 + 39 + 30 + 140 = +248, running 5,488; 3) Melee → battle 5, 41 + 41 + 30 + 140 = +252, running 5,740; 4) Five → battle 6, 43 + 43 + 30 + 75 = +191, running 5,931 (Melee's depth 5 does not reach battle 6); 5) Melee → battle 2, +140, running 6,071; 6) Melee → battle 1, +65, running 6,136
- **AND** nothing else is worth a token (battle 7 is beyond both depths; Resilient, Max 2 Hits and Piercing are covered by no team), so the plan is 6 tokens and 1,136 points

#### Scenario: Maybe clear flags a token but keeps it

- **GIVEN** the worked example and a Maybe clear mark on battle 3's Melee cell
- **WHEN** the plan is computed
- **THEN** the plan is unchanged and token 1 (Melee → battle 3) is flagged Maybe

#### Scenario: Stop here on defeat-all stops the lane there

- **GIVEN** the worked example and a Stop here mark on battle 4's defeat-all cell
- **WHEN** the plan is computed
- **THEN** the plan is Melee → battle 3 +240, Melee → battle 2 +140, Melee → battle 1 +65 (445 points); battles 4 to 6 are not planned

#### Scenario: Stop here on an objective drops only that objective

- **GIVEN** a Stop here mark on battle 2's Melee cell
- **WHEN** the plan is computed
- **THEN** battle 2 is worth +75 to either team and no planned token clears its Melee cell

#### Scenario: Team without a depth plans nothing

- **GIVEN** a team whose current run has no stored depth and no estimate (for example the horde-mode tier read failed)
- **WHEN** the plan is computed
- **THEN** no token uses that team

#### Scenario: Same team continues on a tie

- **GIVEN** the previous planned token was team A on Beta battle 4, and the best Alpha token (team B, battle 2) and the best Beta token (team A, battle 5) are both worth 150
- **WHEN** the next token is chosen
- **THEN** it is team A on Beta battle 5

#### Scenario: Earlier lane wins a remaining tie

- **GIVEN** the best Alpha and Gamma tokens are both worth 150 and neither continues the previous token's team
- **WHEN** the next token is chosen
- **THEN** it is the Alpha token

#### Scenario: V1 parity

- **GIVEN** the cases of V1 `token-estimation-service.spec.ts` (`computeNextToken`, `computeAllTokenUsage`, current points) translated into V2 lanes, cells and teams in the test fixture
- **WHEN** the plan is computed
- **THEN** the token order, teams, battles and points equal V1's, except where a design deviation (design D3) is pinned by its own case

#### Scenario: Worked example on Fabius Bile, V1 parity

- **GIVEN** `lostaBile` with no synced progress, Alpha teams Final Vengeance + Max 2 hits (depth 6), Black Templars (5), No Bolter + Blast (4), No Bolter + Max 2 hits (7) and Final Vengeance (7), Beta teams No Power + Piercing (6), Max 3 hits + Parry (5) and Deep Strike (6), and Gamma teams Min 5 hits + Mechanical (6), No Flying + Flame (5), Infiltrate (4), Mechanical (7), Flame (6) and No Flying (7)
- **WHEN** the plan is computed
- **THEN** it has 55 tokens worth 8,615 points, equal to V1's plan for the same teams and depths; the first-pass tokens are Alpha battles 1 to 6 at 249, 253, 257, 261, 265 and 269, Gamma battles 1 to 6 at 242, 258, 260, 268, 268 and 270, Beta battles 1 to 6 at 238, 242, 246, 250, 254 and 258, then Gamma 7 at 204 and Alpha 7 at 203, followed by 35 second-pass tokens (140 five times, 125 nine times, 100 nine times, 95 seven times, 90 once and 30 four times)

#### Scenario: Stronger team wins a tie where the extra objectives are cleared

- **GIVEN** `votanUthar` Alpha with battles 1 to 3 won at full kill and high scores and Resilient and Max 2 Hits cleared on each, nothing cleared on later battles, no marks
- **AND** two Alpha teams in this order, both with depth 6: **Three** covering Ultramarines, Resilient and Max 2 Hits, and **One** covering Ultramarines
- **WHEN** the plan is computed
- **THEN** One plays battles 1 to 3 (both teams are worth the same there and One covers fewer objectives) and Three plays battles 4 to 6 (its extra objectives score there)

#### Scenario: The team that reaches further wins a tie

- **GIVEN** the same Alpha progress with **One** (depth 4) before **Three** (depth 6)
- **WHEN** the plan is computed
- **THEN** Three plays battles 1 to 6 and One plays nothing

### Requirement: Fewest tokens to fully clear a battle per lane

For each lane the planner SHALL compute, from the lane's teams that have a depth of at least 1, the fewest teams whose covered objectives together include all of the lane's objectives (V1 `computeMinimumTokensToClearBattle`): that count is the tokens a full clear of a battle takes, for the battles every one of those teams reaches. When the teams' covered objectives together miss any lane objective, it SHALL report the objectives no team covers instead.

#### Scenario: Objectives no team covers

- **GIVEN** the worked Uthar Alpha teams (Ultramarines; Ultramarines and Melee)
- **WHEN** the figure is computed
- **THEN** it reports Resilient, Max 2 Hits and Piercing as not covered

#### Scenario: Overlapping teams

- **GIVEN** a lane with objectives 1–5 and teams covering {1, 2}, {2, 3}, {3, 4, 5} and {1, 4}
- **WHEN** the figure is computed
- **THEN** it is 2 ({1, 2} and {3, 4, 5})

#### Scenario: V1 parity

- **GIVEN** the four `computeMinimumTokensToClearBattle` cases of V1's spec
- **WHEN** the figure is computed
- **THEN** each equals V1's (not all covered, five single-objective teams give 5, overlapping coverage, unnecessary teams)

### Requirement: Next token card heads the run tab

The run tab (Current, Next or Last run) SHALL open with a **Next token** card. With a non-empty plan it SHALL show the next token: the first planned token that is not flagged Maybe, whose battle is playable now (its lane's first battle, or synced progress shows the previous battle's defeat-all cleared) and that has no earlier planned token on the same battle, or the first planned token when none qualifies. It SHALL show the token's place in the plan ("<Lane> · token I of N", N the tokens of the run it is spent in), "Battle N", "+P points" with the points icon, the icon and name of each objective it clears (defeat-all included), the team name and its members as the Event board's unit tiles (`data-testid="next-token-team-details"`, five across), and one reason line: "Most points available now" when it is the plan's first token, otherwise "Most points among battles you can play now", or the safest-path reason below. When the event is upcoming it SHALL add the next-run suffix of `legendary-event-run-resolution`. It SHALL carry two actions, each named after the mark it sets, with that mark's icon and a short line under the name saying what it does (REQ-305): **Maybe clear** ("Retry later · all teams wait") and **Stop here** ("Lost: end this team here", or on battle 1 "Lost: drop these objectives"). Maybe clear SHALL mark the token's objective cells Maybe clear (its defeat-all cell when it clears no objective) as one annotation write and leave the team's depth alone; the marks flag every team's token on those cells, so other battles come first. Stop here means the token's team lost and has no chance: past battle 1 it SHALL set that team's manual depth for the current run to the battles before this one (battle number − 1) through the team depth contract, so the plan can give the battle to another team, and only when no other team of the lane reaches the battle (its depth, manual or estimated, is not past it) SHALL it also mark every cell it clears Stop here, saying so in its message ("<team> now plays up to battle N − 1. No other team reaches <lane> battle N, so it is marked Stop here"); on battle 1, where no depth fits (a depth is at least 1), it SHALL drop the objectives the token was for from the team, marking them only when no other team covers them, and a defeat-all-only token there is marked. The writes go out in order and the card and plan recompute at once. When the token's team depth is estimated and the battle is past its safe depth (the card reads Likely clear) and the battle is not battle 1, the card SHALL add a third action, **Try another team** ("Not tried: end this team here", `data-testid="next-token-stop"`): the player chooses to end the team before trying the battle, so it SHALL set that team's manual depth for the current run to battle number − 1 through the team depth contract and mark no cell; the card and plan recompute at once and move on to other teams.

**Safest path to the run's milestone.** Outside the 1-click plan, when the run the tokens are spent in next (its section of the plan) crosses a points milestone, the plan SHALL open with the least risky path that still reaches it: the milestone where the run reaches its last character step (Unlock, 4 stars, 5 stars…), else the run's last milestone. A token's risk reads its team's clear depth for the run: a battle past the estimate's safe depth (Likely clear) is riskier than any safe one, then fewer battles of headroom (to the safe depth, else to the depth) is riskier; a path is as risky as its riskiest token in the run. Each battle playable now (not clearing a Maybe clear cell) SHALL be tried first with the rest planned for points after it; a path reaching the milestone that is strictly safer than the most-points plan's run SHALL replace it (more run points break a tie, then the safer first token), and the forecast and Token plan SHALL follow. Its token's reason SHALL read "Safest battle that still reaches <step> (milestone M) this run", or "Safest battle that still reaches milestone M this run" when the run reaches no step.

The run tab's Run status names the planned token that reaches the next character step (`legendary-event-run-forecast`).

The tokens up next SHALL be the next five planned tokens after the next one that the run the tokens are spent in next still has (none past its section), so a run with one token left lists none.

When there is no next token the card SHALL show an empty state that names what is missing, with the way to fix it (one outline button, except before the first team), checked in this order:

- the progress read is loading → a skeleton; the progress read failed → "Synced progress is unavailable, so there is no token plan";
- every battle of every lane is complete → "Every battle is cleared";
- the event has no team → the suggested first teams (see "The Next token card suggests the first teams"); while its only teams are incomplete (fewer than three members), "Create a team to get a token plan", with a **Create team** button that opens the Teams section of the first lane (Alpha, Beta, Gamma) with points left;
- no team has a depth → "Set how far <team> clears", naming the first team without one, with an **Open team** button that opens its card;
- otherwise (the teams have nothing left they can clear) → "Your teams have nothing left to clear · N points left in <lane>" for the lane with the most points left, with a **Go to Teams** button that opens that lane's Teams section.

The card SHALL NOT render on an archived event. While the roster, plan or clear estimates load it SHALL show its skeleton, which keeps the Order switch's place, the card's top edge and about the height of what the event's card last showed on the device (a planned token when unknown), so the page does not move when the plan arrives; a failed plan read SHALL show the plan's existing failure note.

#### Scenario: Safest battle to the milestone

- **GIVEN** one token left this run, 87 points to milestone 27 whose payout opens the chest that reaches Unlock, a +100 battle at the edge of its team's safe depth and a +95 battle well within a stronger team's
- **WHEN** the card renders
- **THEN** it shows the +95 battle with "Safest battle that still reaches Unlock (milestone 27) this run", and lists no tokens up next

#### Scenario: Card on the worked example

- **WHEN** the run tab renders the worked Uthar Alpha example
- **THEN** the card shows "Alpha · token 1 of 6", "Battle 3", "+240 points", defeat-all, Ultramarines and Melee, team Melee with its three members' tiles, and "Most points available now"

#### Scenario: Flagged and unplayable tokens are skipped

- **GIVEN** the worked example with battle 3's Melee cell marked Maybe clear
- **WHEN** the card renders
- **THEN** it shows Melee → Alpha battle 2, +140, "Most points among battles you can play now", because token 1 is flagged and tokens 2 to 4 need battle 3 won first

#### Scenario: A skipped token's battle is skipped too

- **GIVEN** a plan whose first token is flagged Maybe and whose second token is another team on the same battle
- **WHEN** the card renders
- **THEN** it skips the second token too, because its cells and points assume the first one was played

#### Scenario: Stop here

- **GIVEN** the card shows Melee → Alpha battle 3
- **WHEN** the user presses Stop here
- **THEN** Melee's depth for the run becomes 2; when Ranged on Alpha reaches battle 3 no cell is marked and the plan gives battle 3 to Ranged, and when no other Alpha team reaches it a second write sends `laneId` `alpha`, `battleIndex` 2, `objectiveIds` `[0, 1, 4]`, `status` `stopHere`; either way the card at once shows the new next token

#### Scenario: Try another team on a likely clear

- **GIVEN** the card shows Five → Alpha battle 6, estimated safe through battle 5 (Likely clear)
- **WHEN** the user presses Try another team
- **THEN** Five's depth for the run becomes 5 (manual), no annotation is written, and the card at once shows the next token; on a Safe clear or a manual depth the card shows no Try another team

#### Scenario: No teams

- **GIVEN** the event has no teams and Alpha has points left
- **WHEN** the card renders
- **THEN** it reads "Create a team to get a token plan", and its Create team button opens Alpha's Teams section

#### Scenario: Teams without depth

- **GIVEN** the only team is Melee on Alpha with no stored depth and no estimate
- **WHEN** the card renders
- **THEN** it reads "Set how far Melee clears", and its Open team button opens Melee's card on Alpha

#### Scenario: Nothing left for the teams

- **GIVEN** the worked example after all six planned tokens were played and synced, and Gamma has 9,124 points left
- **WHEN** the card renders
- **THEN** it reads "Your teams have nothing left to clear · 9,124 points left in Gamma", and its Go to Teams button opens Gamma's Teams section

#### Scenario: Archived event

- **WHEN** an archived event's run and Plan tabs render
- **THEN** there is no Next token card, token plan or run forecast

### Requirement: Token plan list

The Plan tab SHALL show, after the Run forecast and the Upgrade impact sections, a **Token plan** section (a level-2 heading with an info button, the Order switch and Expand all / Collapse all beside it), its description line "N tokens · +P points", always open. It SHALL list the planned tokens in **run sections**: the plan's tokens are spent in order across the runs that are not Done, each run taking up to its supply, exactly as the run forecast spends them (`legendary-event-run-forecast`). Each run section SHALL show a points bar of its tokens, one segment per run of consecutive tokens in a lane in that lane's colour, with a gold mark where a reward step is reached, and be headed "Run R · <state> · U of A tokens · +P points · ends at E" (state Now, Next or Planned; U the tokens it uses, A its supply, P their points, E the running points after its last token), or, when it uses none, "Run R · <state>" with "No tokens planned · A tokens available". Tokens that no run's supply covers SHALL follow in a final **Not enough tokens** section headed "N tokens beyond run R's supply" (R the last run). When the run is unknown there SHALL be one section for the Next run. Done runs SHALL have no section.

Within a section, consecutive tokens of the same team SHALL be grouped under the team name, each group edged in its lane's colour; each row shows its number (counted across the whole plan), lane, battle, the icons of the objectives it clears, "+points" and running points, the Maybe flag when flagged, and a marker when the running points cross a points milestone ("Milestone M · +E currency") or, as a gold chip with the step's rarity and stars, when the run forecast reaches an ascension step at that token. Within a team group, consecutive tokens playing the next battle of the same lane and clearing the same cells SHALL fold into one row: its token range, lane and "Battles F–L" (opening the battle info dialog on battle F), the cells, the summed "+points", the running points after its last token, the Maybe flag when any token is flagged, and every milestone and step its tokens reach; a separate expand button (not the row) SHALL reveal the per-battle rows, which then carry the points and markers. While any row folds several battles, an **Expand all** / **Collapse all** button at the top of the list SHALL open or close every folded row at once; the choice is remembered per device, shared by the event page and the plan wizard, and sets how folded rows start, each still toggling on its own. On the event page the team name SHALL open that team in the team editor. Under the list one line per lane with teams SHALL show the fewest tokens per battle ("Alpha: a full clear takes 2 tokens a battle") or the objectives no team covers ("Alpha: no team covers Resilient, Max 2 Hits, Piercing"). With an empty plan the section SHALL be hidden; the Next token card carries the reason.

#### Scenario: Sections on the worked example

- **GIVEN** the worked token plan (6 tokens, 1,136 points from 5,000) and the worked supply (run 1 Done, run 2 Now with 32, run 3 Planned with 68)
- **WHEN** the token plan renders
- **THEN** it shows "Run 2 · Now · 6 of 32 tokens · +1,136 points · ends at 6,136" with tokens 1–6, then "Run 3 · Planned" with "No tokens planned · 68 tokens available", and no section for run 1 and no Not enough tokens section

#### Scenario: Plan longer than the current run

- **GIVEN** a plan of 40 tokens, run 2 Now with 32 tokens and run 3 Planned with 68
- **WHEN** the token plan renders
- **THEN** run 2's section holds tokens 1–32 and run 3's holds tokens 33–40, headed "8 of 68 tokens"

#### Scenario: Plan longer than every run

- **GIVEN** a plan of 110 tokens, run 2 Now with 32 tokens and run 3 Planned with 68
- **WHEN** the token plan renders
- **THEN** run 2 holds tokens 1–32, run 3 tokens 33–100, and "10 tokens beyond run 3's supply" holds tokens 101–110

#### Scenario: Unknown run

- **GIVEN** the run is unknown and the supply is one Next run of 68 tokens
- **WHEN** the token plan renders
- **THEN** it shows one section "Run · Next" holding the tokens up to 68, then Not enough tokens for any beyond

#### Scenario: Milestone marker

- **WHEN** the token plan for the worked example renders
- **THEN** within run 2's section token 3 (running 5,740) carries "Milestone 13 · +85 currency", token 5 (running 6,071) carries "Milestone 14 · +90 currency" and no other row carries a marker

#### Scenario: Grouping

- **WHEN** the worked example's plan renders
- **THEN** run 2's section shows the groups Melee (tokens 1–3), Five (token 4), Melee (tokens 5–6)

#### Scenario: Folded battles

- **WHEN** the worked example's plan renders
- **THEN** Melee's tokens 1–3 (Alpha battles 3, 4 and 5, each clearing the same cells) show as one row "1–3 · Alpha · Battles 3–5" carrying "Milestone 13 · +85 currency"; pressing its expand button shows tokens 1, 2 and 3, token 3 carrying the marker, and pressing "Battles 3–5" opens battle 3's info

#### Scenario: Expand all remembered

- **GIVEN** the plan has a folded row
- **WHEN** the user presses Expand all
- **THEN** every folded row shows its per-battle rows, the button reads Collapse all, and the next visit on this device opens the folded rows expanded

#### Scenario: Team opens its editor

- **WHEN** the user presses "Five" above token 4 on the event page
- **THEN** the team editor opens on Alpha's team Five

#### Scenario: Grouping restarts in a new section

- **GIVEN** tokens 32 and 33 are both team Melee and run 2's supply is 32
- **WHEN** the plan renders
- **THEN** token 32 closes a Melee group in run 2 and token 33 opens a new Melee group in run 3

#### Scenario: Desktop layout

- **WHEN** the plan renders at or above 768px
- **THEN** each section header spans the list and each token is one row with number, lane, battle, objective icons, +points and running points in aligned columns

#### Scenario: Mobile layout

- **WHEN** the plan renders below 768px
- **THEN** each section header wraps to two lines (run and state; tokens, points and ending points) and each token is a two-line row that fits the viewport width without horizontal scroll

### Requirement: Next token card shows missions it progresses

When the Next token card shows a token, it SHALL add a **missions** icon button with the number of current missions of the current run (`legendary-event-missions`: each track's first open mission) the token progresses, excluding untracked missions (`anyBattle`, `winWithoutSummon`), or nothing when it progresses none. Its popover ("Missions it progresses") SHALL list each such mission, premium ones marked, followed in the accent colour by what one play adds ("+X", "~+X" when estimated). The card SHALL show one token only, the Points order's or the Missions order's (see the switch below); it SHALL NOT offer a second, missions-first token beside it. The plan order SHALL NOT change.

#### Scenario: Missions shown

- **GIVEN** the Next token progresses two open missions
- **WHEN** the card renders
- **THEN** its missions button reads 2 and its popover lists both missions with their "+X"

#### Scenario: One token in either order

- **GIVEN** the Next token is Melee → Alpha battle 3, progressing no open mission, and Melee → Beta battle 4 is playable and planned for a later run, progressing "Defeat 75 AdMechs"
- **WHEN** the card renders in Points order or in Missions order
- **THEN** it shows only that order's Next token, with no second token for missions

#### Scenario: No open missions

- **GIVEN** every mission of the current run is done
- **WHEN** the card renders
- **THEN** it shows no missions button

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

### Requirement: Next token card reading order

The Next token card SHALL carry a top edge in the token's lane colour and show its token in this order, on desktop and mobile alike: the token's place ("<Lane> · token I of N"); "Battle N" as a level-3 heading in the card's largest text (24px, semibold, opening the battle info); "+P points" as a pill with the points icon; the objectives it clears as chips, each with a 24px icon and its name at 14px; "Team · <name>" with the missions button, then the members as the Event board's unit tiles, five across; then the clear band, the Maybe flag and the reason line at 14px after a shield icon.

#### Scenario: Battle leads the card

- **WHEN** the run tab renders the worked Uthar Alpha example
- **THEN** the card reads "Alpha · token 1 of 6", then the heading "Battle 3" and the "+240 points" pill, followed by defeat-all, Ultramarines and Melee, then "Team · Melee" and its three members' tiles, then "Most points available now"

#### Scenario: Narrow phone

- **GIVEN** a 360px wide phone and a token whose team is named "No Bolter + Healer + Min 3 hits"
- **WHEN** the card renders
- **THEN** the team name wraps, the five member tiles share the card's width, and nothing scrolls horizontally

### Requirement: Token rows read at touch size on a phone

On a phone the Up next and Token plan rows, run section headers and team headers SHALL use 16px text with a touch pointer and 14px with a mouse; the desktop row grid SHALL keep 14px. The portraits beside a team name in the Token plan SHALL be 32px (`portrait-xs`).

#### Scenario: Rows on a phone

- **GIVEN** a phone with a touch pointer
- **WHEN** the Token plan is expanded
- **THEN** its run header, team header and rows read at 16px and the team's portraits are 32px

### Requirement: Up next is a table of the next tokens

The Next token card SHALL show the tokens up next as a table (`data-testid="up-next-table"`, labelled by the "Up next" heading), one row per token (`data-testid="up-next-row"`), so the next few battles read as a schedule to follow, like V1 Tokenomics' table. On desktop its columns SHALL be: the token's plan number ("#"), "Battle" (a dot in the lane's colour, then "Alpha · Battle 7", opening the battle info), "Clears" (the icons of the cells it clears, with the Maybe clear flag and, in Missions order, its missions button), "Team" (the team button with its members' portraits at 32px, `portrait-xs`, opening the same team popover as the Next token, then the team name, cut to one line with the full name in a tooltip), "Points" ("+85") and "Total" (the running points). On a phone the table SHALL keep three columns, "#", "Battle" and "Points": the Battle cell holds the battle, then the team button (its portraits overlapping more) and the cleared cells on a second line, and the Points cell holds the points only (the running total stays in the Token plan), so nothing scrolls sideways at 360px. The rows read at the touch size of "Token rows read at touch size on a phone". View full plan stays beside the heading.

#### Scenario: Schedule on the worked example

- **GIVEN** the worked Uthar plan of six tokens on desktop
- **WHEN** the run tab renders
- **THEN** the Up next table has the columns #, Battle, Clears, Team, Points and Total and lists the five tokens after the Next token, numbered 2 to 6, each with its team's portraits and name

#### Scenario: Schedule on a phone

- **GIVEN** a 360px wide phone
- **WHEN** the run tab renders a plan with tokens up next
- **THEN** the table shows the columns #, Battle and Points, each battle with its team's portraits and cells under it, and nothing scrolls horizontally

### Requirement: Missions order swaps

On a battle its team clears for sure by the clear estimate (the battle within the team's estimated sure depth), a Missions order token (see Missions order) MAY be played with a swapped lineup when that moves a current mission further than the team's own lineup. A swap SHALL replace a member that does not count for the mission with an owned unit that does, allowed on the lane and meeting every objective the team plays (so the token clears the same cells), picking at each step the pair that keeps the estimate's sure depth highest (for a damage mission, then the unit dealing the larger share of the damage type), and the swapped lineup's estimated sure depth SHALL still reach the battle (it stays a Safe clear). Only missions whose progress depends on the members are swapped for (abilities with an alliance, defeats with an alliance or damage type, damage type, wins without a trait); ability and damage missions keep swapping while a member does not count, the others stop at the first counting member (or, for a win without a trait, once no member has it). There SHALL be no swap on a Likely clear, a team with no estimate, or a battle-only mission. The plan's teams SHALL NOT change: a swap is a suggestion for that battle. A token's swaps SHALL show as "Swap A → B" on its Token plan and Up next rows, and consecutive tokens with different swaps SHALL NOT share a row.

#### Scenario: Swap on a safe clear

- **GIVEN** a team of five Imperial units that clears battles 1-5 for sure (6 at the headline), the current mission "Use 20 abilities with Chaos", and two owned Chaos units that keep battles 1-4 safe together and battle 5 safe alone
- **WHEN** the Missions order is built
- **THEN** battles 3 and 4 swap both Chaos units in, battle 5 swaps one, and battle 6 (a Likely clear) swaps none

#### Scenario: Damage mission swaps

- **GIVEN** a team of two Physical units on a Safe clear, the current mission "Deal 25k Psychic damage", and two owned Psychic units, one dealing only Psychic damage and one half Psychic, that keep the same sure depth
- **WHEN** the team's swaps are built
- **THEN** the first swap plays the all-Psychic unit and the second the half-Psychic one

### Requirement: Grid Stop here on a whole battle ends the planned team

A whole-battle Stop here on battle `b` (`b ≥ 1`) from the progress grid SHALL, besides marking its not-cleared cells, set the current-run manual depth of the team of the first planned token on the battle (else the lane's team reaching it furthest with something left to clear there) to `b`, logged with source `grid`, and show the card's depth toast with Undo. Undo or Clear marks on the battle SHALL put the depth back.

#### Scenario: Grid Stop here on a won battle ends the planned team

- **GIVEN** Lysander Beta battle 11 won in sync with its objectives not cleared, and the plan's first token on it is Psykers (estimated depth 12)
- **WHEN** the player opens battle 11's row action and chooses Stop here
- **THEN** battle 11's five objective cells are marked Stop here, Psykers' depth for the run becomes 10 (manual), a toast reads "Psykers now plays up to battle 10 this run" with Undo, and no token sends Psykers to battle 11 or 12

#### Scenario: Undo puts the depth back

- **GIVEN** the grid Stop here above
- **WHEN** the player presses Undo on the toast, or Clear marks on battle 11
- **THEN** Psykers' depth for the run is back to its estimate (12) and battle 11's cells have their earlier marks

#### Scenario: Battle 1 or no team reaching it

- **GIVEN** a whole-battle Stop here on battle 1, or on a battle no team of the lane reaches
- **WHEN** the player chooses it
- **THEN** only the cells are marked and no depth changes

### Requirement: Stop here marks end the team that fell short

On a battle with Stop here marks, a team whose still-uncleared covered objectives there are all marked (at least one) SHALL plan no later battle of the lane, even when the battle is won. When several teams qualify, only the one reaching the battle that loses the most marked objective points (the earlier on a tie) is stopped, and none when a qualifying team already ends right before the battle (depth equal to its index).

#### Scenario: Objective marks stop only that team

- **GIVEN** the worked Uthar Alpha example with battle 3 won in sync, a team covering Melee and a team covering Piercing, both depth 6, and a Stop here mark on battle 3's Melee cell
- **WHEN** the plan is computed
- **THEN** the Melee team plays no battle after battle 3 and the Piercing team still plays battles 3 to 6

#### Scenario: Whole-battle mark stops the team losing the most

- **GIVEN** the worked example with battle 3 won in sync and every not-cleared cell of battle 3 marked Stop here
- **WHEN** the plan is computed
- **THEN** Melee (Ultramarines and Melee) plays no battle after battle 3, and Five (Ultramarines only) still plays battles 4 to 6

#### Scenario: The team already ends before the battle

- **GIVEN** the same marks and Melee's depth already 2
- **WHEN** the plan is computed
- **THEN** Five still plays battles 4 to 6

### Requirement: Safe-first order

The token plan SHALL also offer a **Safe first** order: the same planned tokens (after the safest path to the run's milestone), re-sorted inside each run section (the whole plan without a token supply) into three tiers: (0) safe clears: tokens not flagged Maybe within the team's safe depth, or of a team with a manual depth or an estimate without bands; (1) likely clears, past the team's estimated safe depth; (2) tokens flagged Maybe. In the 1-click plan (the plan wizard's Review step) each token SHALL be read against its team's safe depth on the run it is spent in, estimated on that run's projected roster; a depth set in the wizard SHALL count as safe throughout, and so SHALL a kept team's battles up to its stored depth, also when its estimate is deeper. Plan order SHALL stay within a tier. A token SHALL never move ahead of the planned token that wins the battle before it nor of an earlier planned token on its own battle, so every token keeps its cells and points and each run its tokens and points. Running points and forecast markers SHALL follow the new order. The Points order, the Run forecast and the Missions order SHALL stay as they are. The Order switch SHALL never list an order that does not exist.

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

#### Scenario: Safe first on the plan wizard's Review step

- **GIVEN** the plan wizard's Review step with the Token plan open in Points order, and a team whose battle 12 is past its safe depth for run 3
- **WHEN** the user picks Safe first
- **THEN** Safe first is selected, run 3 lists its safe clears before that battle 12, and the run keeps its tokens, points and end

#### Scenario: An upgrade makes a battle safe by a later run

- **GIVEN** a draft team safe through battle 5 in run 2 and, with an upgrade ready before run 3, through battle 7 in run 3
- **WHEN** the wizard's token plan is read in Safe first order
- **THEN** its battle 6 is a likely clear in run 2, and its battle 7 a safe clear in run 3

### Requirement: Safe first on the Next token and Up next

In Safe first order the Next token card SHALL show the Safe first order's next token (the same eligibility as the Next token), with the reason "Safe clears first: riskier battles come later this run, for the same run points" when the Points order would show another token, else the Points order's reason, and list the tokens up next in that order. In every order, an Up next row whose battles are past the team's safe depth SHALL carry a "Likely clear" tag, and a row SHALL never fold safe and likely battles together.

#### Scenario: Safe clear before a likely clear worth more

- **GIVEN** Alpha battles 1 to 5 won with Ultramarines, Five (safe depth 5) on battle 6 worth +191 and Melee (manual depth 5) worth +65 on each of battles 1 to 5
- **WHEN** the Next token card is in Safe first order
- **THEN** it shows Melee → Alpha battle 1 with "Safe clears first: riskier battles come later this run, for the same run points", and Five's battle 6 is the order's last token; in Points order it shows Five's battle 6

#### Scenario: Likely clear tag up next

- **WHEN** the worked Uthar example's run tab renders
- **THEN** Five's battle 6 row up next reads "Likely clear" and Melee's rows carry no tag; after picking Safe first it is the last row

### Requirement: Bonus attempts when the plan runs out

Outside the 1-click plan, while the event is active, when the Next token card would read "Your teams have nothing left to clear" and the Now run's forecast still has tokens left over (its supply when there is no forecast), the card SHALL show bonus attempts instead of that empty state: tokens a team could try on a battle open in sync (its lane's first battle, or the previous battle's defeat-all cleared in sync) at or past the battles it reaches this run (its depth, manual or estimated), that earn points as if won, never past a Stop here that ends the team, never on a battle whose defeat-all is marked Stop here, and never on a battle (or a later one) the team missed this run (Didn't clear, or a Stop here remembered for the run). Each attempt SHALL carry a rough chance to clear from the team's clear estimate: 50% at the curve's headline ratio, 90% at its sure ratio, 10% at its stretch ratio, a logistic in the log of the ratio between and beyond them, shown to the nearest 5% and never as 0% or 100%. Attempts SHALL be ranked by points × chance (the higher chance, then lane, then battle on a tie), attempts without a chance after them by points, one attempt per battle.

The best attempt SHALL show as the card's token (lane, "Battle N", points, objectives, team and its tiles) with "About N% to clear" (or "Past this team's clear depth" without a chance) in place of the clear band, the reason "Bonus try past the estimate · S spare tokens this run", and one action, **Didn't clear** ("Show the next try"), in place of Maybe clear and Stop here. Didn't clear SHALL remember on the device, for the event and run, that the team missed the battle, so neither the card nor Close the gap offers the team that battle or a later one again this run, and SHALL say so in a toast with Undo; it SHALL be logged as a failed token result. Up to two more attempts SHALL be listed under "Other tries" as the battle, the team with its chance, and the points. A shown attempt that sync later clears is logged as a cleared token, as a Next token is.

#### Scenario: Plan done with spare tokens

- **GIVEN** both Alpha teams of the worked example at depth 1 with nothing left to clear in battle 1, Alpha battles 1 and 2 won in sync and the Now run with tokens left
- **WHEN** the run tab renders
- **THEN** the Next token card shows a bonus attempt on Alpha battle 3 with its chance, "Bonus try past the estimate · S spare tokens this run" and Didn't clear, not "Your teams have nothing left to clear"

#### Scenario: Didn't clear moves on

- **GIVEN** the card shows Melee → Alpha battle 6 at about 30% and Five → Alpha battle 7 at about 10% under Other tries
- **WHEN** the user presses Didn't clear
- **THEN** Melee is not offered Alpha battle 6 or a later battle again this run, a toast says so with Undo, and the card shows the next attempt

#### Scenario: No spare tokens

- **GIVEN** the teams have nothing left to clear and the Now run has no tokens left over
- **WHEN** the run tab renders
- **THEN** the card shows "Your teams have nothing left to clear · N points left in <lane>" with Go to Teams, as before

### Requirement: The Next token card suggests the first teams

While the event has no team and is not archived, the Next token card SHALL show, in place of the token, the best team of each lane from the player's roster (`data-testid="starter-teams"`): the first proposal of the lane's Suggest teams list, with its default toggles, that adds points. Each lane's row SHALL name the lane, how many battles the team clears by its estimate and the objectives it covers, then show the team's units and its reserve, labelled as one. A lane without such a proposal SHALL be listed with "No team can earn points here right now" in place of a team, and SHALL NOT be saved.

- **Use these teams** ("Use this team" for one) SHALL save every shown team through the plan's write queue: the members, the reserve and the covered objectives of the proposal, the name the team editor would give it, and no depth of its own, so the team follows the clear estimate. It SHALL say how many teams were created and, when some weren't, for which lanes; it SHALL stay disabled while the plan is saving, also after leaving the tab and coming back; and each SHALL be reported as created from a suggestion.
- **Plan this event** SHALL open the 1-click plan wizard, reported with the source `run`.

Without a synced roster the card SHALL say "Your roster isn't synced yet" and offer the sync, with its status. When the roster is synced and no lane has such a proposal, the card SHALL show "No token plan yet" with **Create team**, which opens Alpha's Teams section; it SHALL NOT repeat **Plan this event**, which the tab strip already shows.

#### Scenario: One tap to a token plan

- **GIVEN** a synced roster that can score on every lane, and no team
- **WHEN** the player opens the run tab and taps Use these teams
- **THEN** one team per lane is saved, "3 teams created" shows and the card shows the next token

#### Scenario: A lane the roster can't score on

- **GIVEN** a roster with a scoring team on Alpha and Beta only
- **WHEN** the card renders
- **THEN** it lists Alpha's and Beta's teams, says no team can earn points on Gamma, and Use these teams saves those two

#### Scenario: No synced roster

- **GIVEN** no team and no synced roster
- **WHEN** the card renders
- **THEN** it shows "Your roster isn't synced yet" with Sync with Tacticus, and no Plan this event or Create team

#### Scenario: Nothing in the roster scores

- **GIVEN** a synced roster, no team and no proposal that adds points
- **WHEN** the card renders
- **THEN** it shows "No token plan yet" with Create team only
