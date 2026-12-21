## MODIFIED Requirements

### Requirement: Close the gap

When the Now run's forecast ends short of its next reward step by at most two chests of shards, and a points milestone within the event's ladder would reach that step, the Now run's block (on Plan and in the Current run tab's Run status) SHALL show "Close the gap: +N points for {step}", where N is the fewest extra points this run that reach that milestone. Below it, the system SHALL list up to five pushes: battles the plan leaves out, each planned as one extra token by replanning with that battle put back:

- a team stopped right before a battle marked Maybe clear gets that battle back ("{team} · Maybe clear retry")
- a team whose manual depth is below its clear estimate, with no mark on its next battle, gets one more battle ("{team} · one more battle")
- a Stop here cell is lifted only when another team of the lane reaches the battle ("Try another team: {team}")
- a team whose depth is at or past its clear estimate, with no mark on its next battle and no bonus attempt there it missed this run (Didn't clear), gets that battle as a bonus attempt ("{team} · about N% to clear")

A team is never pushed onto a battle marked Stop here, since Stop here means no chance with that team.

Pushes SHALL be ranked by the points they add to the run net of the token the fixed supply pushes out, one token each (a retry is never counted in the ranking); bonus attempts past the estimate SHALL come after the other pushes, ranked by that gain times their rough chance (`legendary-event-token-plan`, bonus attempts), an even chance without one. Each push SHALL read as two lines: an icon for why it is listed (the Maybe clear mark, a people icon for Try another team, a double chevron for a lowered depth, dice for a try past the estimate), its battle ("{lane} battle {n}") and a check when it alone reaches the step, with its net gain by the points icon on the right; then, smaller, the team (with "about N% to clear" for a try past the estimate) and, by a swap icon, the run token it replaces when the run has no spare token. The cost of a failed attempt ("A failed try costs 1 more token and drops {lane} battle {n} (−points)", or "uses a spare token") SHALL be one footer line when every push shares it, else a short "retry drops {lane} battle {n}" on each push. When no push reaches the step alone, the footer SHALL name the fewest top pushes that do together, or say that even together they fall short. A last footer line SHALL be a legend of the four reason icons ("Checks: Maybe clear · Try another team · Lowered depth · Past the estimate"), so a short list reads as complete. The block is hidden in the 1-click plan draft and when no push adds points.

#### Scenario: One Stop here push closes a one-chest gap

- **GIVEN** Uthar run 1 Now with 3 tokens, 5,000 points, 375 shards (Unlock at 400, 25 shards a chest) and Alpha battle 3's defeat-all marked Stop here
- **WHEN** the forecast is built
- **THEN** it reads "Close the gap: +295 points for Unlock" and lists Alpha battle 3 as a push that closes the gap, replacing Alpha battle 1 (+65)

#### Scenario: Gap too wide

- **GIVEN** the same run with 300 shards (100 short, four chests)
- **WHEN** the forecast is built
- **THEN** no Close the gap block shows

#### Scenario: A try past the estimate

- **GIVEN** the run is one chest short and Melee's depth on Alpha equals its estimate (2), with no mark on battle 3 and spare tokens in the run
- **WHEN** the forecast is built
- **THEN** Close the gap lists Alpha battle 3 for Melee as "Past the estimate" with its rough chance, after any push a mark or a lowered depth left out, and never once Melee missed that bonus attempt this run
