## MODIFIED Requirements

### Requirement: Next token card heads the run tab

The run tab (Current, Next or Last run) SHALL open with a **Next token** card. With a non-empty plan it SHALL show the next token: the first planned token that is not flagged Maybe, whose battle is playable now (its lane's first battle, or synced progress shows the previous battle's defeat-all cleared) and that has no earlier planned token on the same battle, or the first planned token when none qualifies. It SHALL show the token's place in the plan ("<Lane> · token I of N", N the tokens of the run it is spent in), "Battle N", "+P points" with the points icon, the icon and name of each objective it clears (defeat-all included), the team name and its members as the Event board's unit tiles (`data-testid="next-token-team-details"`, five across), and one reason line: "Most points available now" when it is the plan's first token, otherwise "Most points among battles you can play now", or the safest-path reason below. When the event is upcoming it SHALL add the next-run suffix of `legendary-event-run-resolution`. It SHALL carry two actions, each named after the mark it sets, with that mark's icon and a short line under the name: **Maybe clear** ("Might clear with a retry") and **Stop here** ("No chance with this team"). Either one means the token's team fell short, not that no team can clear the battle: it SHALL set that team's manual depth for the current run to the battles before this one (battle number − 1) through the team depth contract, so the plan can give the battle to another team. Only when no other team of the lane reaches the battle (its depth, manual or estimated, is not past it), or on battle 1 where no depth fits (a depth is at least 1), SHALL it also mark the cells as before: Maybe clear marks the token's objective cells Maybe clear (its defeat-all cell too when it clears no objective), and Stop here marks every cell it clears Stop here, as one annotation write for the token's battle. The writes go out in order and the card and plan recompute at once. When the token's team depth is estimated and the battle is past its safe depth (the card reads Likely clear) and the battle is not battle 1, the card SHALL add a third action, **Try another team** ("End this team after battle N − 1", `data-testid="next-token-stop"`): the player chooses to end the team before trying the battle, so it SHALL set that team's manual depth for the current run to battle number − 1 through the team depth contract and mark no cell; the card and plan recompute at once and move on to other teams.

**Safest path to the run's milestone.** Outside the 1-click plan, when the run the tokens are spent in next (its section of the plan) crosses a points milestone, the plan SHALL open with the least risky path that still reaches it: the milestone where the run reaches its last character step (Unlock, 4 stars, 5 stars…), else the run's last milestone. A token's risk reads its team's clear depth for the run: a battle past the estimate's safe depth (Likely clear) is riskier than any safe one, then fewer battles of headroom (to the safe depth, else to the depth) is riskier; a path is as risky as its riskiest token in the run. Each battle playable now (not clearing a Maybe clear cell) SHALL be tried first with the rest planned for points after it; a path reaching the milestone that is strictly safer than the most-points plan's run SHALL replace it (more run points break a tie, then the safer first token), and the forecast and Token plan SHALL follow. Its token's reason SHALL read "Safest battle that still reaches <step> (milestone M) this run", or "Safest battle that still reaches milestone M this run" when the run reaches no step.

The run tab's Run status names the planned token that reaches the next character step (`legendary-event-run-forecast`).

The tokens up next SHALL be the next five planned tokens after the next one that the run the tokens are spent in next still has (none past its section), so a run with one token left lists none.

When there is no next token the card SHALL show an empty state that names what is missing, with one outline button that leads to the fix, checked in this order:

- the progress read is loading → a skeleton; the progress read failed → "Synced progress is unavailable, so there is no token plan";
- every battle of every lane is complete → "Every battle is cleared";
- the event has no team → "Create a team to get a token plan", with a **Create team** button that opens the Teams section of the first lane (Alpha, Beta, Gamma) with points left;
- no team has a depth → "Set how far <team> clears", naming the first team without one, with an **Open team** button that opens its card;
- otherwise (the teams have nothing left they can clear) → "Your teams have nothing left to clear · N points left in <lane>" for the lane with the most points left, with a **Go to Teams** button that opens that lane's Teams section.

The card SHALL NOT render on an archived event. While the roster, plan or clear estimates load it SHALL show its skeleton; a failed plan read SHALL show the plan's existing failure note.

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

### Requirement: Next token card reading order

The Next token card SHALL carry a top edge in the token's lane colour and show its token in this order, on desktop and mobile alike: the token's place ("<Lane> · token I of N"); "Battle N" as a level-3 heading in the card's largest text (24px, semibold, opening the battle info); "+P points" as a pill with the points icon; the objectives it clears as chips, each with a 24px icon and its name at 14px; "Team · <name>" with the missions button, then the members as the Event board's unit tiles, five across; then the clear band, the Maybe flag and the reason line at 14px after a shield icon.

#### Scenario: Battle leads the card

- **WHEN** the run tab renders the worked Uthar Alpha example
- **THEN** the card reads "Alpha · token 1 of 6", then the heading "Battle 3" and the "+240 points" pill, followed by defeat-all, Ultramarines and Melee, then "Team · Melee" and its three members' tiles, then "Most points available now"

#### Scenario: Narrow phone

- **GIVEN** a 360px wide phone and a token whose team is named "No Bolter + Healer + Min 3 hits"
- **WHEN** the card renders
- **THEN** the team name wraps, the five member tiles share the card's width, and nothing scrolls horizontally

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
