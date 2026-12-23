## MODIFIED Requirements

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
