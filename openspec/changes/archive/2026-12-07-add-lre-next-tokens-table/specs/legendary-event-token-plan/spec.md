## MODIFIED Requirements

### Requirement: Next token card heads the run tab

The run tab (Current, Next or Last run) SHALL open with a **Next token** card. With a non-empty plan it SHALL show the next token: the first planned token that is not flagged Maybe, whose battle is playable now (its lane's first battle, or synced progress shows the previous battle's defeat-all cleared) and that has no earlier planned token on the same battle, or the first planned token when none qualifies. It SHALL show the team name with a team button (`data-testid="next-token-team-details"`) showing the members' portraits stacked over one another, whose popover shows the members as the Teams view's unit chips (portrait ringed in rarity colour, stars, rank icon, ability levels), the lane, "Battle N", "+P points", the icon and name of each objective it clears (defeat-all included), and one reason line: "Most points available now" when it is the plan's first token, otherwise "Most points among battles you can play now", or the safest-path reason below. When the event is upcoming it SHALL add the next-run suffix of `legendary-event-run-resolution`. It SHALL carry two actions, each named after the mark it sets, with that mark's icon and a short line under the name: **Maybe clear** ("Might clear with a retry") and **Stop here** ("No chance with this team"). Either one means the token's team fell short, not that no team can clear the battle: it SHALL set that team's manual depth for the current run to the battles before this one (battle number − 1) through the team depth contract, so the plan can give the battle to another team. Only when no other team of the lane reaches the battle (its depth, manual or estimated, is not past it), or on battle 1 where no depth fits (a depth is at least 1), SHALL it also mark the cells as before: Maybe clear marks the token's objective cells Maybe clear (its defeat-all cell too when it clears no objective), and Stop here marks every cell it clears Stop here, as one annotation write for the token's battle. The writes go out in order and the card and plan recompute at once. When the token's team depth is estimated and the battle is past its safe depth (the card reads Likely clear) and the battle is not battle 1, the card SHALL add a third action, **Try another team** ("End this team after battle N − 1", `data-testid="next-token-stop"`): the player chooses to end the team before trying the battle, so it SHALL set that team's manual depth for the current run to battle number − 1 through the team depth contract and mark no cell; the card and plan recompute at once and move on to other teams.

**Safest path to the run's milestone.** Outside the 1-click plan, when the run the tokens are spent in next (its section of the plan) crosses a points milestone, the plan SHALL open with the least risky path that still reaches it: the milestone where the run reaches its last character step (Unlock, 4 stars, 5 stars…), else the run's last milestone. A token's risk reads its team's clear depth for the run: a battle past the estimate's safe depth (Likely clear) is riskier than any safe one, then fewer battles of headroom (to the safe depth, else to the depth) is riskier; a path is as risky as its riskiest token in the run. Each battle playable now (not clearing a Maybe clear cell) SHALL be tried first with the rest planned for points after it; a path reaching the milestone that is strictly safer than the most-points plan's run SHALL replace it (more run points break a tie, then the safer first token), and the forecast and Token plan SHALL follow. Its token's reason SHALL read "Safest battle that still reaches <step> (milestone M) this run", or "Safest battle that still reaches milestone M this run" when the run reaches no step.

The run tab's Run status names the planned token that reaches the next character step (`legendary-event-run-forecast`).

The tokens up next SHALL be the next five planned tokens after the next one that the run the tokens are spent in next still has (none past its section), so a run with one token left lists none.

When there is no next token the card SHALL name what is missing, checked in this order:

- the progress read is loading → a skeleton; the progress read failed → "Synced progress is unavailable, so there is no token plan";
- every battle of every lane is complete → "Every battle is cleared";
- the event has no team → "Add a team on <lane> to get a plan", naming the first lane (Alpha, Beta, Gamma) with points left, linking to that lane's Teams section;
- no team has a depth → "Set how far <team> clears", naming the first team without one, linking to its card;
- otherwise (the teams have nothing left they can clear) → "Your teams have nothing left to clear · N points left in <lane>" for the lane with the most points left, linking to that lane's Teams section.

The card SHALL NOT render on an archived event. While the roster, plan or clear estimates load it SHALL show its skeleton; a failed plan read SHALL show the plan's existing failure note.

#### Scenario: Safest battle to the milestone

- **GIVEN** one token left this run, 87 points to milestone 27 whose payout opens the chest that reaches Unlock, a +100 battle at the edge of its team's safe depth and a +95 battle well within a stronger team's
- **WHEN** the card renders
- **THEN** it shows the +95 battle with "Safest battle that still reaches Unlock (milestone 27) this run", and lists no tokens up next

#### Scenario: Card on the worked example

- **WHEN** the run tab renders the worked Uthar Alpha example
- **THEN** the card shows team Melee with its team button (the three members' portraits stacked, its popover showing the three unit chips), "Alpha · Battle 3", "+240 points", defeat-all, Ultramarines and Melee, and "Most points available now"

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
- **THEN** it reads "Add a team on Alpha to get a plan" and links to Alpha's Teams section

#### Scenario: Teams without depth

- **GIVEN** the only team is Melee on Alpha with no stored depth and no estimate
- **WHEN** the card renders
- **THEN** it reads "Set how far Melee clears" and links to Melee's card on Alpha

#### Scenario: Nothing left for the teams

- **GIVEN** the worked example after all six planned tokens were played and synced, and Gamma has 9,124 points left
- **WHEN** the card renders
- **THEN** it reads "Your teams have nothing left to clear · 9,124 points left in Gamma" and links to Gamma's Teams section

#### Scenario: Archived event

- **WHEN** an archived event's run and Plan tabs render
- **THEN** there is no Next token card, token plan or run forecast

### Requirement: Next token card Points / Missions switch

Whenever a Missions order exists and the card shows a token, the Next token card SHALL offer the same Points / Missions switch as the Token plan, sharing its remembered choice. In Missions order the card SHALL show the first token of the Missions order that meets the Next token's eligibility (else its first), with its reason "Finishes this run's open missions soonest, for the same run points" and its missions button listing what it adds to each mission it moves ("done" on the one it finishes); then the quick mission inputs for the current run (the next run before run 1 or between runs): its Regular missions, and its Premium missions with Show paid options on, each with the Done and Plan to complete counts, saved like the run inputs drawer (`legendary-event-run-inputs`); then the tokens up next in Missions order, each with its own missions button.

#### Scenario: Missions on the card

- **GIVEN** a Missions order that puts Alpha battle 2 first and the Next token is Alpha battle 3
- **WHEN** the user picks Missions on the Next token card
- **THEN** the card shows Alpha battle 2 with a missions button whose popover marks "Defeat 75 AdMechs" done, the run's mission inputs and five tokens up next, and the Token plan opens in Missions order too

#### Scenario: Setting a mission done from the card

- **GIVEN** the card in Missions order during run 2
- **WHEN** the user picks "Defeat 30 Necrons", Uthar's second regular mission, with no mission done
- **THEN** run 2's inputs save with 2 done and Plan to complete at least 2

## ADDED Requirements

### Requirement: Up next is a table of the next tokens

The Next token card SHALL show the tokens up next as a table (`data-testid="up-next-table"`, labelled by the "Up next" heading), one row per token (`data-testid="up-next-row"`), so the next few battles read as a schedule to follow, like V1 Tokenomics' table. On desktop its columns SHALL be: the token's plan number ("#"), "Battle" ("Alpha · Battle 7", opening the battle info), "Clears" (the icons of the cells it clears, with the Maybe clear flag and, in Missions order, its missions button), "Team" (the team button with its members' portraits at 32px, `portrait-xs`, opening the same team popover as the Next token, then the team name, cut to one line with the full name in a tooltip), "Points" ("+85") and "Total" (the running points). On a phone the table SHALL keep three columns, "#", "Battle" and "Points": the Battle cell holds the battle, then the team button (its portraits overlapping more) and the cleared cells on a second line, and the Points cell holds the points only (the running total stays in the Token plan), so nothing scrolls sideways at 360px. The rows read at the touch size of "Token rows read at touch size on a phone". View full plan stays beside the heading.

#### Scenario: Schedule on the worked example

- **GIVEN** the worked Uthar plan of six tokens on desktop
- **WHEN** the run tab renders
- **THEN** the Up next table has the columns #, Battle, Clears, Team, Points and Total and lists the five tokens after the Next token, numbered 2 to 6, each with its team's portraits and name

#### Scenario: Schedule on a phone

- **GIVEN** a 360px wide phone
- **WHEN** the run tab renders a plan with tokens up next
- **THEN** the table shows the columns #, Battle and Points, each battle with its team's portraits and cells under it, and nothing scrolls horizontally
