## ADDED Requirements

### Requirement: The Next token card suggests the first teams

While the event has no team and is not archived, the Next token card SHALL show, in place of the token, the best team of each lane from the player's roster (`data-testid="starter-teams"`): the first proposal of the lane's Suggest teams list, with its default toggles, that adds points. Each lane's row SHALL name the lane, how many battles the team clears by its estimate and the objectives it covers, then show the team's units. A lane without such a proposal SHALL be left out.

- **Use these teams** ("Use this team" for one) SHALL save every shown team through the plan's write queue: the members, the reserve and the covered objectives of the proposal, the name the team editor would give it, and no depth of its own, so the team follows the clear estimate. It SHALL say how many teams were created, and each SHALL be reported as created from a suggestion.
- **Plan this event** SHALL open the 1-click plan wizard, reported with the source `run`.

When no lane has such a proposal (no synced roster, or nothing in it scores), the card SHALL show "No token plan yet" with **Plan this event** and **Create team**, which opens Alpha's Teams section.

#### Scenario: One tap to a token plan

- **GIVEN** a synced roster that can score on every lane, and no team
- **WHEN** the player opens the run tab and taps Use these teams
- **THEN** one team per lane is saved, "3 teams created" shows and the card shows the next token

#### Scenario: A lane the roster can't score on

- **GIVEN** a roster with a scoring team on Alpha and Beta only
- **WHEN** the card renders
- **THEN** it lists Alpha and Beta, and Use these teams saves those two

#### Scenario: No synced roster

- **GIVEN** no team and no clear estimates
- **WHEN** the card renders
- **THEN** it shows "No token plan yet" with Plan this event and Create team

## MODIFIED Requirements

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
