## ADDED Requirements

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
