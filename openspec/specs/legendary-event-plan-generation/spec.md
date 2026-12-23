# legendary-event-plan-generation Specification

## Purpose

Defines the 1-click plan's model: the points target for any ascension step, the ceiling a roster can reach within the token supply, the verdict per step, the greedy upgrade recommendations and the teams generated per lane for each run's projected roster.

## Requirements

### Requirement: Points target for a chosen ascension step

For a chosen step of the event unit (any step after its synced progression: `unlock`, `fourStars`, `fiveStars`, `blueStar`, and later steps the catalog defines) and the plan's **horizon** run, the planner SHALL compute the points target exactly as the reward projection does for the next step (`legendary-event-reward-projection`), with the chosen step's cumulative shard threshold in place of the next step's and only the future runs up to the horizon counted for missions, bundles and close shards. Steps already reached SHALL NOT be offered.

#### Scenario: Unlock on Uthar

- **GIVEN** the reward projection's worked Uthar example (P 5,000, C 120, K 10, S 250, run 3 inputs 10 missions and the bundle, unit not owned) and the horizon run 3
- **WHEN** the target for Unlock is computed
- **THEN** it equals the projection: 16 chests, 1,180 currency from points, milestone 22 at 10,000 points, 5,000 points to go

#### Scenario: Step beyond the ladder

- **GIVEN** a step whose chests required exceed the event's chest count
- **WHEN** its target is computed
- **THEN** it is "not reachable by the end of this run"

#### Scenario: Missions after the horizon do not count

- **GIVEN** run 2 is the next run, run 3 has 10 missions planned and the horizon is run 2
- **WHEN** a step's target is computed
- **THEN** run 3's mission currency is not counted

### Requirement: Ceiling and verdict per step

The planner SHALL compute a roster's **ceiling** as the run forecast's ending points for the horizon run (`legendary-event-run-forecast`) when the token plan is built from the teams generated for that roster (see team generation), each token played at the depth its team has in the run the token falls in. A run in which no team can play leaves the rest of that run's tokens unplanned; planning carries on with the next run's tokens. Each offered step SHALL get a verdict:

- **Reachable now** when its points target ≤ the ceiling of the synced roster (or "enough currency now");
- **Needs upgrades** when it is not, and its points target ≤ the ceiling with every recommended upgrade;
- **Close** when even those leave it short by at most 2% of its points target;
- **Too ambitious** (labelled "Out of reach") otherwise, or when not reachable by the end of the horizon run.

Each verdict SHALL carry the points short ("3,864 points short with your roster") and a Too ambitious step SHALL name the highest step that is Reachable now or Needs upgrades. The default target is that step too, never a Close one.

#### Scenario: Unlock needs upgrades

- **GIVEN** the Unlock target of 10,000 points and a synced roster whose generated teams score only on Alpha, giving a ceiling of 6,136 points (the worked token plan)
- **AND** the recommended upgrades raise the ceiling to 10,450
- **WHEN** the verdict is computed
- **THEN** Unlock is Needs upgrades, "3,864 points short with your roster"

#### Scenario: Too ambitious names the best step

- **GIVEN** Blue star's target exceeds the ceiling with every recommended upgrade and Five stars' does not
- **WHEN** the verdicts are computed
- **THEN** Blue star is Too ambitious with "Five stars is the highest step within reach"

#### Scenario: A near miss is close

- **GIVEN** Blue star needs 18,250 points, so 2% is 365, and every upgrade brings the ceiling to 17,989
- **WHEN** the verdict is computed
- **THEN** Blue star, 261 short, is Close, and a ceiling of 17,800 (450 short) would make it Too ambitious

#### Scenario: Ceiling at an earlier horizon

- **GIVEN** the forecast ends run 2 on 9,000 points and run 3 on 15,000
- **WHEN** the horizon is run 2
- **THEN** the ceiling is 9,000

### Requirement: Upgrade recommendations close the shortfall

The planner SHALL recommend upgrade goals greedily, once per draft economy, starting from the upgrades it is given (the player's own, then those of the plan just created), which are listed first in that order whatever they add while they are ready in time, until nothing adds ceiling in time for the horizon run, 40 recommendations are chosen, or at least 12 are chosen and the ceiling reaches the highest points target on offer:

1. candidates are rank-ups of one to three ranks of a unit, applied on top of the unit's recommendations already chosen (at most six ranks per unit across them), for the lanes' current team members, the four strongest owned units per objective and the two locked units per objective with the most points per battle (a single rank rarely moves a team a battle). Units the player left out are never candidates. A rank-up above what the unit's rarity allows starts with one Ascension to the lowest progression that allows it; a locked unit's starts with Unlock, and Unlock alone is also a candidate. Star promotions are never a candidate on their own: a rank adds far more power than a star;
2. a candidate's farming days are the goal farming estimate of the unit's chain from its synced state on its own. To score it, its ready date is the previous recommendation's plus those days, and it counts only for runs starting after that date. A candidate that helps no run is dropped;
3. each candidate's score is the ceiling gain over the current selection divided by its farming days (at least 1);
4. the highest score wins the round; ties prefer the higher master table total across all served events, then the higher horde-mode multiplier, then the localized name;
5. the winner's real ready date, energy and scarcest resource are the estimate of every recommendation farmed together, in order, from one stock and one day's energy, so nothing in the inventory counts twice. When that makes it miss the horizon run it is dropped and the next best is tried; when it moves it to a later run it is scored again.

An upgrade it is given that misses the horizon run SHALL be farmed after every other recommendation and listed last, with no points and no run it helps: it takes no day, no stock and no suggestion from the others, and its unit gets no suggestion of its own.

A step's recommendations SHALL be the list's prefix up to the first one whose ceiling reaches the step's target (all of them when none does; none when Reachable now). A unit's Active goal that already covers a candidate SHALL be reused (shown as "already planned") instead of creating a new one. Each recommendation SHALL report its unit, steps, the ceiling gain, its ready date and the first run it helps.

#### Scenario: The player's own upgrade comes first

- **GIVEN** the player added an upgrade that adds no points
- **WHEN** recommendations are computed
- **THEN** it is listed first with 0 points, and the ready dates of the others count its farming before theirs

#### Scenario: The player's own upgrade misses the run

- **GIVEN** the player added an upgrade that can't be ready before the horizon run
- **WHEN** recommendations are computed
- **THEN** the suggestions, their dates and the ceiling are the same as without it, and it is listed last with 0 points

#### Scenario: Goal ready too late is dropped

- **GIVEN** run 3 starts on 15 April 2027 (estimated) and a candidate Rank goal is estimated to finish on 1 May 2027
- **WHEN** recommendations are computed
- **THEN** the candidate is not recommended

#### Scenario: Two upgrades need the same material

- **GIVEN** the stock holds enough of a material for one of two rank-ups, and each alone would be ready today
- **WHEN** both are recommended
- **THEN** the first is ready today and the second after farming the material again

#### Scenario: More than 12 upgrades fit before the run

- **GIVEN** the highest step on offer needs 1,800 points more than the synced ceiling, every recommendation adds 100 points, and they are all ready before run 3 starts
- **WHEN** recommendations are computed
- **THEN** 18 are recommended

#### Scenario: Every step within reach ends the list at 12

- **GIVEN** the first five recommendations already bring the highest step on offer within reach
- **WHEN** recommendations are computed
- **THEN** the list ends at 12 recommendations

#### Scenario: Existing goal reused

- **GIVEN** Tigurius has an Active Rank goal to Diamond1 and the rank-up to Diamond1 is the best candidate
- **WHEN** recommendations are computed
- **THEN** it is listed as already planned and no new goal is created for it

#### Scenario: Tie prefers wider value

- **GIVEN** two candidates with equal scores whose units have master table totals 11,538 and 9,200
- **WHEN** one is chosen
- **THEN** it is the 11,538 unit's

#### Scenario: A rank above the rarity cap brings its ascension

- **GIVEN** Calgar is Epic one red star at Gold1, the Epic cap
- **WHEN** candidates are built for him
- **THEN** they are Gold2, Gold3 and Diamond1, each starting with an Ascension to Legendary:RedThreeStars, and there is no candidate that only adds stars

### Requirement: Teams are generated per lane for each run's roster

For each lane and each run that is not Done, the planner SHALL build a team set on that run's **projected roster** (the synced roster plus every chosen goal estimated to finish before the run's start, applied as Goals Preview does): starting from the lane's existing teams (none when the user chose Replace my teams), repeatedly add the team suggestion (`legendary-event-team-suggestions`, Only unlocked on, on the projected roster) with the highest gain until none gains or the lane holds 6 teams. A generated team's depth for each run SHALL be its clear estimate on that run's projected roster; a kept, unedited team's depth SHALL be the higher of its saved depth for that run and that estimate.

#### Scenario: Keep existing teams

- **GIVEN** Alpha already has team Melee and the user keeps their teams
- **WHEN** teams are generated
- **THEN** Melee stays first on Alpha and generated teams are added after it

#### Scenario: Later run gets a deeper team

- **GIVEN** a chosen Rank goal for Calgar finishing before run 3
- **WHEN** teams are generated
- **THEN** a team holding Calgar has run 3's depth from the upgraded Calgar and run 2's from the synced one

### Requirement: The upgrade recommendation search runs in slices

The planner SHALL run the upgrade recommendation search in slices: after 8 ms a slice SHALL yield to the browser once its current candidate evaluation, or its current timing of the list farmed together, ends, and resume in a later task. The result SHALL equal an unsliced run's.

Assumptions:

- One evaluation takes ~2.3 ms on a desktop CPU (benchmark 2026-10-23, 68 owned units, three lanes).
- A farming estimate is not split, so an uncached chain can overrun the budget by one estimate.

#### Scenario: A round no longer blocks the page

- **GIVEN** a round of 170 candidate evaluations at 2.3 ms each (391 ms of work)
- **WHEN** the search runs that round
- **THEN** each slice runs four evaluations (after three, 6.9 ms is still under 8 ms; after four, 9.2 ms is over it), so the round runs as 43 tasks (170 ÷ 4 = 42.5, rounded up), none longer than 8 ms plus one evaluation (10.3 ms)

#### Scenario: Same result as an unsliced search

- **GIVEN** the Uthar plan fixtures
- **WHEN** the search runs once in slices and once to completion in one go
- **THEN** both give the same recommendation list (units, steps, gains, ready dates, first runs) and the same final ceiling

### Requirement: The search restarts only when its inputs change

The search SHALL restart only when the settled draft economy (see `legendary-event-plan-wizard`) changes; it runs on the default team adjustments, so Teams-step edits do not restart it. The planning inputs (catalog event, roster, stored plan, goal targets, unit power) SHALL be frozen when the wizard first has them all, so background refetches and late translation loads do not restart it. A roster sync while the wizard is open is planned with once the user presses Update plan (see `legendary-event-plan-wizard`).

#### Scenario: A refetch does not restart the search

- **GIVEN** the search is in its third round
- **WHEN** the stored plan is refetched with unchanged data, or the character-name translations finish loading
- **THEN** the search continues from where it was and does not start again from round 1

### Requirement: A step's recommendations are final once they reach it

A step's recommendations (the prefix up to the first one whose ceiling reaches the step's target) SHALL be final as soon as that recommendation is found, and at once when the step is Reachable now (it has none; the wizard then ticks the next step's, `legendary-event-plan-wizard`), while the search carries on for the other steps. This holds because the search is greedy and a recommendation, once found, never changes.

#### Scenario: The target's recommendations are final before the search ends

- **GIVEN** the Unlock target of 10,000 points, a synced ceiling of 6,136, and a search whose first three recommendations bring the ceiling to 7,400, 9,100 and 10,450
- **WHEN** the third recommendation is found and the search continues looking for more
- **THEN** Unlock's recommendations are final: those three, with gains 1,264, 1,700 and 1,350 points (7,400 − 6,136; 9,100 − 7,400; 10,450 − 9,100)
- **AND** the steps above Unlock still wait for the search to end before their verdicts settle

### Requirement: Farming estimates count every shard source a new goal starts with

A chain's farming days SHALL count the unit's reachable campaign nodes and:

- for an ascension, Onslaught at the player's saved sector for the unit's alliance, for regular and Mythic shards; an unlock never counts Onslaught;
- for an unlock or an ascension of a unit whose regular shards no reachable campaign node drops, every daily-shop offer of those regular shards. Mythic-shard offers are not counted.

Mythic shards SHALL come only from Onslaught. A chain with shards that no counted source supplies cannot be estimated and is not recommended.

#### Scenario: Onslaught shortens an ascension

- **GIVEN** an ascension needs 12 shards, a campaign node gives 1 a day and the saved Onslaught sector gives 3 a day
- **WHEN** its farming days are estimated
- **THEN** it takes 3 days instead of 12

#### Scenario: Shop-only unit is estimated

- **GIVEN** no reachable campaign node drops a unit's shards and a shop sells 2 of them a day
- **WHEN** an ascension that needs 12 shards is estimated
- **THEN** it takes 6 days instead of being left out

#### Scenario: Unlock does not count Onslaught

- **GIVEN** a unit that is not owned, with no reachable campaign node and no shop offer for its shards, and a saved Onslaught sector
- **WHEN** its unlock is estimated
- **THEN** it cannot be estimated
