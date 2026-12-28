# goal-farming-estimates Specification

## Purpose

Defines consistent recipe-aware inventory and calendar semantics for every V2 goal-farming estimate, so identical planning inputs produce the same material demand regardless of which page presents the result.

## Requirements

### Requirement: Crafted inventory is applied before recipe expansion

The system SHALL use an owned crafted upgrade to satisfy a matching crafted requirement before expanding that requirement into farmable base materials. Only the unsatisfied crafted remainder SHALL be recursively expanded.

#### Scenario: Player owns the required top-level crafted upgrade

- **GIVEN** a goal requires a crafted upgrade and the player owns enough copies of that exact crafted upgrade
- **WHEN** the system derives the goal's farmable material demand
- **THEN** the owned copies satisfy the requirement and none of that crafted upgrade's recipe ingredients are added to the farming estimate

#### Scenario: Player owns a nested crafted ingredient

- **GIVEN** a required crafted upgrade contains another crafted upgrade in its recursive recipe and the player owns some copies of that nested crafted upgrade
- **WHEN** the system derives the farmable material demand
- **THEN** the owned nested copies are consumed at that recipe level and only the remaining nested requirement is expanded into base materials

#### Scenario: Crafted inventory is not decrafted for an unrelated need

- **GIVEN** the player owns a crafted upgrade whose recipe contains a base material needed elsewhere, but no goal requires that crafted upgrade
- **WHEN** the system allocates inventory
- **THEN** the crafted upgrade is not converted into ingredient credit for the unrelated base-material need

### Requirement: Crafted inventory respects goal priority and farming stages

The system SHALL share one crafted-inventory pool across all account-wide Active goals. It SHALL consume that pool in canonical global priority order and, within each goal, in farming-stage order. Project membership or filter SHALL not restart the pool.

#### Scenario: Two goals require the same crafted upgrade

- **GIVEN** two Active goals in different projects require the same crafted upgrade and owned copies cover only the globally higher-priority goal
- **WHEN** the combined estimate is calculated
- **THEN** the higher-priority goal consumes the copies and the lower-priority goal's remainder expands for farming

#### Scenario: One goal has multiple farming stages

- **GIVEN** multiple ordered stages of one goal need the same crafted upgrade and inventory covers only an earlier stage
- **WHEN** the combined estimate is calculated
- **THEN** the earlier stage consumes the inventory and the later stage retains its unsatisfied demand

### Requirement: Shared estimate consumers use the same derived demand

Goals/Insights, Today, Bonus Raids, and Raids Plan SHALL use the same recipe-aware need
derivation for the same goal, player, inventory, catalog, campaign eligibility, selected
acquisition sources, and planning-setting inputs.

#### Scenario: The same project is viewed through Today and Raids Plan

- **GIVEN** a selected project whose goals use owned crafted inventory
- **WHEN** Today and Raids Plan calculate their schedules
- **THEN** Raids Plan's Today day uses the same derived demand and schedule as the Today page

#### Scenario: The same goals are summarized in Insights

- **GIVEN** Goals/Insights and Dailies receive identical goal, player, inventory, catalog,
  campaign eligibility, and daily-energy inputs
- **WHEN** both calculate total farmable material demand
- **THEN** they apply crafted inventory with the same priority and recipe semantics

#### Scenario: A goal with shop and Onslaught sources is viewed through multiple consumers

- **GIVEN** an Ascension goal whose selected acquisition sources include a daily-shop offer and
  Onslaught
- **WHEN** Goals/Insights, Today, and Raids Plan derive that goal's remaining shard demand
- **THEN** each applies the same shop and Onslaught contribution and arrives at the same
  campaign farming demand and schedule

### Requirement: Completion dates are inclusive of the first farming day

The system SHALL treat the reference date as Day 1 for an estimate that requires farming. An N-day estimate SHALL complete N - 1 calendar days after the reference date; a zero-day estimate SHALL complete on the reference date.

#### Scenario: One-day estimate

- **GIVEN** an estimate whose remaining demand is completed within one farming day
- **WHEN** its completion date is calculated
- **THEN** the completion date equals the reference date

#### Scenario: Multi-day estimate

- **GIVEN** an estimate that requires N farming days where N is greater than one
- **WHEN** its completion date is calculated
- **THEN** the completion date is N - 1 calendar days after the reference date

#### Scenario: No farming remains

- **GIVEN** existing inventory already covers all farmable demand
- **WHEN** the estimate is calculated as zero days
- **THEN** the completion date equals the reference date

### Requirement: Simultaneous rewards contribute to one raid yield

The system SHALL calculate a farm node's expected resource yield as the sum of every reward entry for that resource and battle that is granted by the same raid. A catalog-provided combined effective rate SHALL take precedence over the guaranteed fallback rate.

#### Scenario: Combined elite shard location

- **GIVEN** a catalog location is guaranteed and has a combined effective rate of `1.079`
- **WHEN** the estimator calculates that node's shard yield
- **THEN** one raid contributes `1.079` expected shards rather than `1`

#### Scenario: Cached catalog has split simultaneous entries

- **GIVEN** a cached catalog contains separate `1` guaranteed and `0.079` potential locations for the same shard and battle
- **WHEN** the estimator builds farm-node candidates
- **THEN** it combines them into one node with an expected yield of `1.079` and applies the battle's attempt cap only once

### Requirement: Selected acquisition sources are simulated concurrently across farming days

For an Unlock or Ascension goal, the estimator SHALL simulate every selected acquisition
source **concurrently across farming days** against one shared remaining shard requirement. On
each simulated day, each selected source contributes the shards it makes available **that
day**, each bounded by its own daily limit:

- campaign farming — bounded by the node's daily attempt cap and then that day's energy
  budget;
- a shop offer — bounded by its per-day purchasable amount on the offer's available weekdays,
  and zero on other weekdays;
- Onslaught — bounded by its per-run shard yield at the current Onslaught run cadence.

The day's combined contribution SHALL reduce the shared remaining requirement. A source SHALL
never contribute negative shards, a day's combined contribution SHALL be capped at the
then-remaining requirement, and the goal SHALL complete on the first day the remaining
requirement reaches zero. This supersedes any model that estimates a single source in
isolation or treats selected sources as alternatives (for example taking the maximum of a
campaign-only and an Onslaught-only day count).

#### Scenario: Sources combine additively toward one requirement

- **GIVEN** an Ascension goal needing 100 regular shards with a campaign node (≈6 shards/day
  after its attempt cap), Onslaught (≈7 shards/day), and a guaranteed daily shop offer
  (10 shards/day) all selected
- **WHEN** the estimate is derived
- **THEN** the three per-day contributions are summed each day against the 100-shard
  requirement and the completion date reflects roughly 100 / 23 days, not the campaign-only
  or Onslaught-only day count

#### Scenario: Combined daily supply is capped at the remaining requirement

- **GIVEN** the final simulated day begins with 5 shards still required and the selected
  sources together make 23 shards available that day
- **WHEN** that day is simulated
- **THEN** only 5 shards are credited, the requirement reaches zero, and no surplus is carried
  into any other goal or resource

#### Scenario: A source contributes nothing on a day it is unavailable

- **GIVEN** a selected shop offer available only on Tuesday and Friday
- **WHEN** a Wednesday is simulated
- **THEN** that offer contributes zero shards that day and never a negative amount

#### Scenario: Deselecting a source restores campaign demand

- **GIVEN** a goal with a selected shop source
- **WHEN** the user deselects that shop source
- **THEN** the remaining simulation covers the full outstanding requirement from the still-
  selected sources and the campaign farming demand and estimate rise accordingly

### Requirement: A selected shop source supplies a bounded, expected-value per-day amount

A selected daily-shop offer SHALL be projected to supply, on each weekday the offer can
appear, its expected purchasable shards for that weekday — `shardsPerPurchase` times
`maxPurchasesPerDay` times the probability that the offer's slot resolves to this unit's
shards on that weekday — and zero on other weekdays. For a slot with a single day-matching
variant that probability SHALL be 1. For a rotating slot whose day-matching variants yield
more than one reward, the probability SHALL be the offer's variant weight over the sum of the
weights of that slot's day-matching variants, after excluding variants ruled out by a
resolvable lock condition. This supply SHALL NOT consume daily energy and SHALL NOT add raids
to any farm schedule, and the offer's currency cost SHALL NOT block or alter the estimate.

#### Scenario: Guaranteed daily offer

- **GIVEN** a shop offer that is the only reward its slot can yield, available every day, at 5
  shards per purchase and a cap of 2 purchases per day
- **WHEN** its shard supply is projected
- **THEN** it supplies 10 shards on every simulated day

#### Scenario: Rotating-slot offer is credited at its expected value

- **GIVEN** a shop slot that on Tuesday and Friday resolves to either this unit's shards or
  another unit's shards at equal weight, at 5 shards per purchase and a cap of 2 per day
- **WHEN** this unit's shard supply from that offer is projected
- **THEN** it supplies an expected 5 shards on each Tuesday and Friday (2 × 5 × 0.5) and zero
  on other days

#### Scenario: Availability-day bounding

- **GIVEN** a shop offer granting 5 shards per purchase, a cap of 1 purchase per day, that can
  appear on 3 weekdays with probability 1
- **WHEN** its weekly shard supply is projected
- **THEN** it supplies at most 15 shards per week and nothing on the other 4 days

#### Scenario: No energy or raids consumed

- **WHEN** a shop source contributes shards to a goal
- **THEN** the goal's daily energy budget and raid counts are unchanged by that contribution

### Requirement: A selected Onslaught source supplies its per-run shard yield

For a Character Ascension goal with Onslaught selected, the system SHALL project Onslaught's
shard supply from the per-run yield for the player's saved Onslaught progress and the current
Onslaught run cadence, consuming no daily energy. Each run pays the reward row of the rarity
the unit has when it runs: the goal's remaining regular shards SHALL be split by the rarity they
are farmed at (owned shards pay for the earliest steps; a step's shards are farmed at the rarity
of the progression it starts from, and the goal's steps start from the later of its saved start
and the unit's current progression). The Onslaught tokens SHALL be the sum, per farming rarity,
of that rarity's shards ÷ its per-run yield, rounded up; the projected supply SHALL use the
effective per-run average (remaining shards ÷ those runs). Regular-shard steps SHALL NOT use the
mythic-shard reward because the target crosses Mythic; mythic-shard steps use the Mythic row. The goal's ascension-orb requirement and orb
estimate SHALL NOT be affected by Onslaught selection.

When the catalog's Onslaught rewards dataset has no row for the sector and tier of the player's
saved Onslaught progress, the system SHALL treat the Onslaught source as supplying zero shards
per run — the source is unavailable, the goal's full shard demand stays on its other sources — and
SHALL NOT abort the estimate or raise an error to the user. The same SHALL apply when the unit's
alliance has no saved Onslaught progress (`isSet: false`): its Stone 1 placeholder SHALL NOT be
used. Every estimate consumer (Today, Plan insights, per-project estimates, the goal creation
preview, and the Onslaught page) SHALL apply this same fallback.

Assumptions:

- Onslaught run cadence is 1.5 runs per day.
- Per-run yield is the midpoint of the reward row's range for the farming rarity; tier 4
  (sector complete) uses the tier-3 row.
- The unit promotes as soon as a step's shards are in hand (orbs are not waited for).

#### Scenario: Onslaught reduces shard demand only

- **GIVEN** a Character Ascension goal with Onslaught selected
- **WHEN** the estimate is derived
- **THEN** Onslaught's projected per-run shards reduce the campaign shard demand while the
  goal's ascension-orb requirement is unchanged

#### Scenario: Onslaught cadence

- **WHEN** Onslaught's shard supply is projected over a period
- **THEN** it uses the current Onslaught run cadence rather than a campaign raid schedule

#### Scenario: Worked example — tokens for a Legendary goal at Gold · Sector complete

- **GIVEN** a Legendary Imperial character needing 100 shards, Onslaught selected, Imperial saved
  at Gold tier 4, and catalog row Gold-3 Legendary 16–18
- **WHEN** the estimate is derived
- **THEN** per-run yield = (16 + 18) / 2 = 17 shards, and Onslaught tokens = ceil(100 / 17) = 6

#### Scenario: Goal crosses a rarity with the promotion shards owned

- **GIVEN** an Epic 3★ Imperial character who owns the shards to promote to Legendary, an
  Ascension goal to Legendary blue 1 with 340 shards left to farm, Onslaught selected, and
  Imperial saved at Gold tier 4 (Epic 10–11, Legendary 16–18)
- **WHEN** the estimate is derived
- **THEN** all 340 shards are farmed at Legendary: Onslaught tokens = ceil(340 / 17) = 20

#### Scenario: Goal farms in two rarities

- **GIVEN** the same character and row, with 21 shards left to farm while Epic and 34 while
  Legendary
- **WHEN** the estimate is derived
- **THEN** Onslaught tokens = ceil(21 / 10.5) + ceil(34 / 17) = 4, and the supply uses 55 ÷ 4
  shards per run

#### Scenario: Goal chained above the roster

- **GIVEN** the same Epic 3★ character and an Ascension goal from Legendary 3★ to Legendary
  blue 1 queued after the goal that promotes it
- **WHEN** the estimate is derived
- **THEN** the goal's shards use the Legendary row, not the roster's Epic row

#### Scenario: Reward row missing for the player's sector and tier

- **GIVEN** a Character Ascension goal with Onslaught selected, saved Onslaught progress at Gold sector tier 4, and a rewards dataset with no Gold row
- **WHEN** the estimate is derived
- **THEN** Onslaught contributes zero shards per run, the campaign shard demand is unchanged by Onslaught, the estimate completes, and no error is shown

#### Scenario: Alliance never saved

- **GIVEN** a Character Ascension goal for an Imperial character with Onslaught selected, and the API reporting Imperial as `{ Stone, 1, isSet: false }`
- **WHEN** the estimate is derived
- **THEN** Onslaught contributes zero shards and zero tokens, and the estimate completes

### Requirement: The estimator attributes contributed shards to each selected source

When the estimator simulates an Unlock or Ascension goal's selected acquisition sources
concurrently across farming days, it SHALL record how many shards **each individual selected
non-campaign source** contributed over the whole run — separately per shop offer and for the
Onslaught source — not only the combined flat supply per shard resource. This per-source
attribution SHALL be available to estimate consumers alongside the goal's day count, energy,
and raid totals.

The sum of every source's attributed contribution plus the campaign-farmed amount SHALL equal
the goal's satisfied shard requirement. A source that was offered but not selected, or that
contributed nothing (for example an offer whose weekdays never came up before the goal
completed), SHALL be attributed zero.

#### Scenario: Two shop offers and Onslaught each attributed separately

- **GIVEN** an Ascension goal needing 100 regular shards with Onslaught and two different shop
  offers selected, all supplying the same shard resource
- **WHEN** the estimate is derived
- **THEN** the result reports each shop offer's contributed shard total and Onslaught's
  contributed shard total separately, and those plus the campaign-farmed shards sum to 100

#### Scenario: Unavailable-day offer attributed zero

- **GIVEN** a selected shop offer available only on a weekday the simulation never reaches
  before the goal completes
- **WHEN** the estimate is derived
- **THEN** that offer's attributed contribution is zero and the other sources' attributions
  are unchanged

#### Scenario: Contribution attribution does not change day count or energy

- **GIVEN** the same goal and selected sources
- **WHEN** the estimate is derived with and without reading the per-source attribution
- **THEN** the goal's day count, completion date, energy total, and raid total are identical;
  only the additional per-source breakdown is new

#### Scenario: Attribution is independent of the order sources were selected

- **GIVEN** two selected sources that supply the same shard resource
- **WHEN** the estimate is derived twice with those two sources in opposite order
- **THEN** each source's attributed contribution is identical between the two runs (the split on
  the day the requirement is exhausted does not depend on selection order)

### Requirement: A Machine-of-War Ability goal costs every advancing ability track

For a Machine-of-War Ability goal, the farming demand and resource-cost derivation SHALL
account for **every** ability track whose target is above its start, not only the first.
When both the primary and secondary tracks advance in one goal, the derived material needs,
farming stages, and any day-by-day estimate SHALL include the level transitions of both
tracks. A goal that advances only one track SHALL be costed for that track only.

#### Scenario: Both tracks advance

- **GIVEN** a Machine-of-War Ability goal whose primary track runs from level 3 to level 6
  and whose secondary track runs from level 2 to level 5
- **WHEN** the goal's material needs and farming stages are derived
- **THEN** the result includes the badge and component needs for the primary 3→6
  transitions and for the secondary 2→5 transitions

#### Scenario: Only one track advances

- **GIVEN** a Machine-of-War Ability goal whose primary track runs from level 3 to level 6
  and whose secondary track starts and ends at level 2
- **WHEN** the goal's material needs are derived
- **THEN** the result covers only the primary 3→6 transitions

#### Scenario: Estimate reflects both tracks

- **GIVEN** a Machine-of-War Ability goal advancing both tracks and a farming strategy that
  splits the range into stages
- **WHEN** the day-by-day completion estimate is computed
- **THEN** the estimate reflects the combined material demand of both tracks rather than a
  single track's demand

### Requirement: Resource need for an already-attained goal target is zero

Once the player's synced state already satisfies a goal's configured target, that goal's derived resource need SHALL be zero, regardless of any inventory amount that would otherwise be netted against a nonzero catalog cost. This applies starting with the Unlock goal type, whose resource need previously ignored whether the character was already owned and derived a need from shard inventory alone.

Assumptions:

- Unlock shard catalog cost is keyed by the character's initial rarity.
- "Already owned" for an Unlock goal means the character is present in the player's synced roster.

#### Scenario: Character is already unlocked

- **GIVEN** an Unlock goal for a character whose initial rarity carries a catalog cost of 40 unlock shards, the player owns 5 shards of that resource in inventory, and the character is already present in the player's owned roster
- **WHEN** the goal's resource need is derived
- **THEN** the derived shard need is 0, not the 35 shards that netting 40 against 5 owned would otherwise produce

#### Scenario: Character is not yet unlocked

- **GIVEN** the same Unlock goal, the same 40-shard catalog cost, and the same 5 owned shards, but the character is not present in the player's owned roster
- **WHEN** the goal's resource need is derived
- **THEN** the derived shard need is 35 (40 required minus 5 owned)

### Requirement: A plan estimate spends one shared daily energy budget in configured priority order

For all account-wide Active goals estimated together, the system SHALL simulate one daily energy budget per calendar day, consumed in canonical global priority order. Each goal farms with energy remaining after higher-priority goals and completes on the first day its remaining farmable demand reaches zero. Reordering global priority SHALL change resulting dates. Project views SHALL project per-goal results from this single run, not recalculate a smaller pool. An isolated goal estimate SHALL remain a distinct, explicitly labeled plan-of-one result and SHALL not share resources with other goals. V1's per-material budget model intentionally differs.

Assumptions this requirement depends on:

- Daily energy is `planningSettings.dailyEnergy`, held constant for each simulated day.
- Each battle's daily attempt cap and the energy pool are shared across all Active goals, including goals in different projects.
- Selected shop and Onslaught supply is applied before energy spend and is not energy-bounded; a lower-priority goal can finish on an exhausted-energy day.
- Paused, Completed, and Archived goals do not consume the pool; membership and Current plan do not choose execution scope.

#### Scenario: Worked example — two goals sharing one 100-energy day

- **GIVEN** a 100-energy daily budget and a farm node costing 10 energy per raid with no binding attempt cap
- **AND** a Trajann Rank goal first globally needs 25 raids (250 energy), while an Aesoth Rank goal second globally needs 10 raids (100 energy), even if the two belong to different projects
- **WHEN** the plan estimate runs
- **THEN** Day 1 spends 100 on 10 Trajann raids (15 remain), Day 2 spends 100 on 10 Trajann raids (5 remain), Day 3 spends 50 on 5 Trajann raids and 50 on 5 Aesoth raids (5 remain), and Day 4 spends 50 on the final 5 Aesoth raids
- **AND** Trajann completes in 3 calendar days and Aesoth in 4, while Aesoth alone takes 1 day

#### Scenario: Reordering priorities reorders the dates

- **GIVEN** the same two goals and budget with Aesoth moved first globally
- **WHEN** the plan estimate runs
- **THEN** Aesoth completes on Day 1 and Trajann on Day 4

#### Scenario: An isolated estimate does not share the pool

- **WHEN** the Aesoth goal from the example is estimated in isolation
- **THEN** it completes in 1 day, explicitly distinct from its 4-day global-plan result

#### Scenario: Energy-free supply completes a goal on an exhausted day

- **GIVEN** Trajann drains all Day 1 energy and a lower-priority goal's selected shop offer supplies its entire remaining shard need that day
- **WHEN** Day 1 is simulated
- **THEN** the lower-priority goal completes on Day 1 despite zero remaining energy

### Requirement: Campaign farming considers only unlocked nodes

When the estimator chooses campaign nodes to farm a material, it SHALL consider only nodes the player has already unlocked, judged from the player's synced campaign progress, as V1 does. A node the player has not unlocked SHALL NOT be selected, priced, or used to compute energy or completion dates, even when it would be the cheapest node in the catalog. This applies to every consumer of the shared estimate (Goals, Today, Raids Plan, blockers, Insights). A material with no unlocked node available SHALL be treated as having no farm location (the existing blocked-goal behavior), not as farmable at a locked node. A goal that restricts its own farm locations SHALL still be limited to those locations, further limited to the unlocked ones.

#### Scenario: A cheaper locked node is ignored

- **GIVEN** a material is cheapest at a node the player has not unlocked and next cheapest at an unlocked node
- **WHEN** the plan estimate is computed
- **THEN** the material is farmed at the unlocked node, and its energy is priced at that node

#### Scenario: No unlocked node

- **GIVEN** every node that drops a needed material is locked for the player
- **WHEN** the goal's estimate is computed
- **THEN** the goal is reported as blocked for lack of a farm location, and no energy is attributed to a locked node

#### Scenario: Consumers agree

- **GIVEN** a locked node would be cheapest for a material
- **WHEN** Goals, Today and Raids Plan each show energy for a goal using that material
- **THEN** all three use the same unlocked-node choice

### Requirement: Within a goal's turn, the longest-to-finish material is farmed first

When a goal farms on a simulated day, the system SHALL spend that goal's share of the daily energy on its still-unfinished materials in descending order of time to finish, as V1 does (`sortLocationsForRaiding`). A material's time to finish SHALL be its remaining count divided by the items per day its selected farm nodes can yield, where each node yields at most the smaller of what the daily energy budget affords and what its daily attempt cap allows, times its drop rate. Ties SHALL keep the material's existing order. A material's nodes SHALL be spent in their existing node order. This ordering SHALL NOT change goal-priority order across goals, the per-battle daily attempt caps shared across every goal and material, inventory allocation, or the set of farm nodes selected.

Assumption: the daily energy budget used for time to finish is `planningSettings.dailyEnergy`, not the energy left after higher-priority goals.

#### Scenario: A capped bottleneck material is farmed before a cheap one

- **GIVEN** a 100-energy day and one goal needing material A (30 remaining) from a 5-energy node capped at 4 attempts (drop rate 1) and material B (30 remaining) from a 10-energy node with no binding cap
- **WHEN** Day 1 is simulated
- **THEN** the goal farms material A first (4 raids, 20 energy) and then material B with the remaining energy
- **AND** material A's time to finish (30 / 4 = 7.5 days) is longer than material B's (30 / 10 = 3 days)

#### Scenario: Bottleneck-first finishes a mixed goal sooner

- **GIVEN** a goal whose cheap materials are uncapped and whose expensive materials are capped per node, at 538 energy per day
- **WHEN** the goal is estimated
- **THEN** it completes no later than under cheapest-node-first ordering
- **AND** for the Neurothrope fixture it completes in 3 days rather than 5

#### Scenario: Equal time to finish keeps the existing order

- **GIVEN** two materials with equal time to finish
- **WHEN** a day is simulated
- **THEN** they are farmed in their existing material order

#### Scenario: Cross-goal order and shared caps are unchanged

- **GIVEN** two goals with different global priorities that farm the same node
- **WHEN** a day is simulated
- **THEN** the higher-priority goal is still spent first, and both goals draw on the same per-battle daily attempt cap

### Requirement: The plan schedule records each selected shop offer's per-day purchases

For every plan day, the schedule SHALL record, per goal and per selected shop offer, the offer's projected contribution that day: the expected purchases (expected shards divided by the offer's shards per purchase), the expected shards, and the currency spent (expected purchases times the offer's cost, in the offer's currency). Only days on which the offer contributes more than zero SHALL carry an entry. These records SHALL be derived from the same per-source attribution the estimator already computes and SHALL NOT change raid entries, energy, completion dates or any estimate outcome; the offer's cost SHALL NOT block or alter the estimate. Their sum over all days for one goal SHALL equal that goal's attributed shop shards.

#### Scenario: A guaranteed offer on its weekdays

- **GIVEN** an Unlock goal with a selected war-shop offer of 5 shards per purchase, 2 purchases per day, available on SUN, TUE and FRI
- **WHEN** the plan schedule is built
- **THEN** each SUN, TUE and FRI day carries an entry of 2 expected purchases, 10 shards and the corresponding currency, and other days carry none

#### Scenario: Entries never alter the estimate

- **GIVEN** the same goal with and without shop entries recorded
- **WHEN** completion dates, raids and energy are compared
- **THEN** they are identical

#### Scenario: Campaign-only goal has no shop entries

- **GIVEN** a goal with no selected shop offers
- **WHEN** the plan schedule is built
- **THEN** no day carries a shop entry for it

### Requirement: The plan schedule records each selected Onslaught source's per-day runs

For every plan day, the schedule SHALL record, per goal with a selected Onslaught source, that day's projected contribution: the expected shards the source supplied and the expected runs (expected shards divided by the source's average shards per run). Only days on which the source contributes more than zero SHALL carry an entry. These records SHALL derive from the same per-source attribution the estimator already computes and SHALL NOT change raid entries, energy, completion dates, the projected Onslaught token total or any other estimate outcome. Onslaught runs consume no daily energy and SHALL NOT be reported as raids.

#### Scenario: A constant Onslaught supply

- **GIVEN** an Ascension goal with a selected Onslaught source of 4 shards per run at 1.5 runs per day
- **WHEN** the plan schedule is built
- **THEN** each day until the goal completes carries an entry of 1.5 runs and 6 shards

#### Scenario: Onslaught entries never alter the estimate

- **GIVEN** the same goal with and without Onslaught entries recorded
- **WHEN** completion dates, raids, energy and projected tokens are compared
- **THEN** they are identical

#### Scenario: A goal without Onslaught has no entries

- **GIVEN** a goal whose acquisition sources do not include Onslaught
- **WHEN** the plan schedule is built
- **THEN** no day carries an Onslaught entry for it

### Requirement: Selected Mythic-material shop offers supply that material's need

For a Rank, Upgrade, or Machine-of-War Ability goal, each Mythic-material shop offer the goal uses
(its explicit selection, or every available offer when it has none — see
`goal-mythic-material-sources`) SHALL be simulated as an energy-free per-day supplier of that
material, with the same expected-value rule as a shard shop offer: on each weekday the offer can
appear it supplies amount-per-purchase × maximum purchases per day × the chance its slot resolves to
this material that weekday, and zero on other weekdays. It SHALL be applied to the goal's current
farming stage before that day's campaign energy, alongside any campaign farming of the same
material, SHALL NOT consume energy or add raids, and its currency cost SHALL NOT block or alter
the estimate. A Mythic material with no eligible campaign node SHALL NOT be reported as unavailable
while at least one used offer supplies it. Contributions SHALL be attributed per offer as for shard
shop offers. Estimates SHALL be anchored to the goal's current progression and expressed in the
material's own item count.

Assumptions:

- Purchases are 1 item each for the four Mythic materials in the current catalog.
- Expected values may be fractional; the simulation treats them as continuous amounts.
- Within one day, offers are applied in a stable order by offer id.

#### Scenario: Ragnar's Venerable Battle Mark (worked example)

- **GIVEN** a Ragnar Rank goal whose current stage still needs 6 Venerable Battle Mark after
  inventory, no eligible campaign node for it, a roster owning a blue-star unit, no saved
  selection (so the Guild, Crusade, and Rogue Trader offers are used), no other goal using those
  offers, and the reference date Monday 2026-10-05
- **WHEN** the estimate is computed
- **THEN** the simulation proceeds:
  - Day 1 (Mon): no offer appears; remaining 6
  - Day 2 (Tue): Crusade supplies 3 × 1 × 1 = 3 (remaining 3), Guild supplies 2 × 1 × 1 = 2
    (remaining 1)
  - Days 3–5 (Wed–Fri): no offer appears; remaining 1
  - Day 6 (Sat): Crusade supplies 3 × 0.25 = 0.75 (remaining 0.25), Guild supplies the remaining
    0.25 of its 2 × 0.25 = 0.5
- **AND** the Venerable Battle Mark requirement is met on Day 6 (2026-10-10), attributed 3.75 to
  Crusade, 2.25 to Guild, and 0 to Rogue Trader, with no energy or raids spent on it

#### Scenario: Opt-out leaves the blocker

- **GIVEN** the same goal saved with an explicit empty Mythic-material selection
- **WHEN** the estimate is computed
- **THEN** Venerable Battle Mark ×6 is reported as unavailable and the goal has no finite
  completion date

### Requirement: A shop offer's daily capacity is shared across goals in priority order

When several goals are estimated together (Goals/Insights plan figures, Today, Raids Plan), each
shop offer's supply on a simulated day SHALL be one pool shared by every goal that uses that
offer. Goals SHALL draw from it in canonical global priority order; each goal SHALL take at most
what it still needs and at most what higher-priority goals left that day. Unused capacity SHALL NOT
carry over to the next day. This SHALL apply to Mythic-material offers and to shard offers alike
(a shard offer is shared only by goals of its own unit, such as that unit's Unlock and Ascension
goals). A single-goal estimate such as the
goal-creation preview SHALL treat the goal as the only user of its offers.

Assumption: a shop's daily purchase cap is per account, not per goal.

#### Scenario: Two goals share Venerable Battle Mark offers (worked example)

- **GIVEN** the Ragnar goal from the worked example above at priority 1, and a Dreadnought
  (`ultraDreadnought`) Ability goal at priority 2 that needs 3 Venerable Battle Mark after
  inventory, with no eligible campaign node and the same default offers, reference date Monday
  2026-10-05
- **WHEN** the plan is computed
- **THEN** the shared pools are consumed:
  - Day 2 (Tue): Ragnar takes Crusade 3 and Guild 2 (remaining 1); both pools are empty, so
    Dreadnought gets 0 (remaining 3)
  - Day 6 (Sat): Ragnar takes Crusade 0.75 and Guild 0.25 (done); Dreadnought takes the Guild
    pool's remaining 0.25 (remaining 2.75)
  - Day 7 (Sun): Dreadnought takes Crusade 0.75, Guild 0.5, and Rogue Trader 1 (remaining 0.5)
  - Day 9 (Tue): Dreadnought takes 0.5 of Crusade's 3 (done)
- **AND** Ragnar's Venerable Battle Mark requirement is met on Day 6 (2026-10-10) and the
  Dreadnought's on Day 9 (2026-10-13), not on Day 2 as it would be if each goal had the offers to
  itself

#### Scenario: Single-goal preview ignores other goals

- **GIVEN** the same two goals exist and the user previews a new Dreadnought goal in the creation
  dialog
- **WHEN** the preview estimate is computed
- **THEN** it treats the Dreadnought as the only user of the offers

#### Scenario: Shard offers of different units are not shared

- **GIVEN** two goals for different units, each using its own unit's shard shop offer
- **WHEN** the plan is computed
- **THEN** each goal draws only on its own unit's shard offer, unreduced by the other goal

### Requirement: Upgrade goals contribute farming demand

An Active Upgrade goal SHALL contribute, to every shared estimate consumer (Today's raids, the
Raids Plan/Schedule, plan insights, remaining-resources and overview metrics), a single flat need
made of each target's upgrade × quantity expressed as farmable base upgrades. The goal SHALL be
ordered by canonical global priority like any other goal and SHALL have no farming stages. Owned
inventory SHALL be netted by the existing priority-ordered allocation, not inside the goal. A
Paused goal SHALL contribute nothing. A goal whose resulting need is empty SHALL be omitted.

Assumptions:

- An Upgrade goal targets base (non-crafted) upgrades; the create picker offers no crafted ids.
- Inventory is shared across goals and consumed in global priority order.

#### Scenario: Upgrade goal appears in Today and the Schedule

- **GIVEN** an Active Upgrade goal for `ultraApothecary` targeting `upgArmC002` × 5, with 0 owned
- **WHEN** Today's raids and the Raids Schedule are calculated
- **THEN** both include a farming need of 5 `upgArmC002` attributed to that goal

#### Scenario: Priority orders the goal

- **GIVEN** two Active goals competing for the same daily energy, the Upgrade goal at higher
  global priority
- **WHEN** the plan is calculated
- **THEN** the Upgrade goal's materials are farmed before the lower-priority goal's

#### Scenario: Inventory covers the target

- **GIVEN** an Upgrade goal for `upgArmC002` × 5 and 5 owned
- **WHEN** the plan is calculated
- **THEN** the goal contributes no farming and does not appear in the schedule

### Requirement: Upgrade goals do not double-charge slots a Rank or Ability goal already claims

When an Upgrade goal carries a range and an earlier or later Rank/Ability goal on the same unit
charges pieces of a targeted upgrade inside that range, the Upgrade goal's need for that upgrade
SHALL be reduced by the number of such overlapping pieces, capped at the Upgrade goal's own
quantity for that upgrade. A piece is a range slot holding the targeted upgrade, or one unit of a
targeted base material inside a crafted slot's recipe (expanded recursively), so a base-material
pre-farm overlaps a Rank goal whose slots are all crafted. The Upgrade goal SHALL claim up to its
quantity of those pieces so that a later goal sees them covered, making the total independent of
goal order. A Rank/Ability goal SHALL charge a slot with claimed pieces only its unclaimed base
pieces, and SHALL charge a Machine of War transition's other recipe entries even when an Upgrade
goal claimed one of them. Slots the player has already applied SHALL NOT count as overlap. A goal
without a range (or, for a Machine of War, without a range on a track) SHALL be additive for that
scope.

Assumptions:

- A Character rank slot at rank R is the upgrade applied while at R to reach the next rank
  (`rankUpUpgrades`).
- A Machine of War level n→n+1 uses recipe row n−1 of its track, as `mowAbilityUpgradeIds` does.
- Owned inventory is 0 in the examples so only slot overlap is shown.

#### Scenario: Character overlap, Rank goal first (worked example)

- **GIVEN** `ultraApothecary` (Incisus), whose Stone1 and Stone2 rank-up rows each contain one
  `upgArmC002` and whose Stone3 row contains none; an Active Rank goal Stone1→Stone3 (priority 1)
  and an Active Upgrade goal with `rankRange` Stone2→Stone4 targeting `upgArmC002` × 5 (priority 2)
- **WHEN** the plan is calculated
- **THEN** the Rank goal charges 2 `upgArmC002` (Stone1 slot, Stone2 slot); the Upgrade goal's
  range holds 1 `upgArmC002` slot (Stone2), already claimed, so its need is 5 − min(5, 1) = 4;
  total 6, not 7

#### Scenario: Same goals, Upgrade goal first

- **GIVEN** the same goals with the Upgrade goal at priority 1
- **WHEN** the plan is calculated
- **THEN** the Upgrade goal needs 5 and claims 1 slot (Stone2); the Rank goal charges only its
  uncovered Stone1 slot = 1; total 6 — the same as when the Rank goal runs first

#### Scenario: Deduction is capped at the Upgrade quantity

- **GIVEN** a Rank goal Stone1→Stone3 (priority 1) and an Upgrade goal with `rankRange`
  Stone1→Stone3 targeting `upgArmC002` × 1 (priority 2); the range holds 2 `upgArmC002` slots
- **WHEN** the plan is calculated
- **THEN** the overlap is 2 but the deduction is capped at 1, so the Upgrade need is 0 and the
  total is 2 (the Rank goal's own charge)

#### Scenario: Machine of War overlap per track

- **GIVEN** `astraOrdnanceBattery` whose primary recipe rows 0 and 3 each contain `upgDmgC002`
  and rows 1 and 2 contain none; an Ability goal primary 1→3 (rows 0–1, priority 1) and an Upgrade
  goal with `activeRange` 1→5 (rows 0–3) targeting `upgDmgC002` × 3 (priority 2)
- **WHEN** the plan is calculated
- **THEN** the Ability goal charges 1 `upgDmgC002` (row 0); the Upgrade goal overlaps 1 slot, so
  its need is 3 − 1 = 2; total 3, not 4

#### Scenario: Base material inside crafted Rank slots (pre-farm)

- **GIVEN** a character whose Stone1 and Stone2 rows each hold one crafted item made of 2
  `upgArmC002` + 1 `upgDmgC002`; an Upgrade goal with `rankRange` Stone1→Stone3 targeting
  `upgArmC002` × 3 (priority 1) and a Rank goal Stone1→Stone3 (priority 2)
- **WHEN** the plan is calculated
- **THEN** the Upgrade goal needs 3 `upgArmC002` and claims 3 of the 4 pieces in the range; the
  Rank goal charges 1 `upgArmC002` and 2 `upgDmgC002`; total 4 `upgArmC002`, not 7
- **AND** with the Rank goal first, the Rank goal charges 4 and the Upgrade goal 0

#### Scenario: No range is additive

- **GIVEN** a Rank goal charging 2 `upgArmC002` and an Upgrade goal with no range targeting
  `upgArmC002` × 5
- **WHEN** the plan is calculated
- **THEN** the demand is 2 + 5 = 7, with owned inventory netted by priority afterwards

### Requirement: Onslaught tokens are shared across goals in priority order

When several goals are estimated together (Goals/Insights plan figures, Today, Schedule), the
Onslaught run cadence SHALL be one daily pool of runs shared by every goal with Onslaught selected.
Goals SHALL draw runs from it in canonical global priority order; each goal SHALL take at most the
runs its remaining shard need requires (its need over its shards per run) and at most the runs
higher-priority goals left that day. A goal that completes partway through a day SHALL leave its
unused runs to the next goal. Unused runs SHALL NOT carry over to the next day. Regular and Mythic
Onslaught sources SHALL draw on the same pool, and a goal's runs SHALL go to its regular shards
before its Mythic shards. A single-goal estimate such as the goal-creation preview SHALL treat the
goal as the only user of Onslaught.

When an Ascension goal with Onslaught selected needs Mythic shards, its Mythic shard demand SHALL
enter the multi-goal day-loop (Goals/Insights, Today, Schedule), supplied by Mythic Onslaught runs
from the shared pool and by the goal's selected Mythic shop offers. Without Onslaught, Mythic shards
SHALL stay count-only in those consumers, as before.

Assumption: Onslaught tokens are per account, not per goal.

#### Scenario: The first Onslaught goal takes every run

- **GIVEN** two Ascension goals whose only selected source is Onslaught, at 1.5 runs per day:
  Kharn at priority 1 needing 12 shards at 4 shards per run, and Calgar at priority 2 needing 6
  shards at 2 shards per run
- **WHEN** the plan is computed
- **THEN** Days 1 and 2 give Kharn 1.5 runs (6 shards) each and Calgar none, so Kharn completes
  on Day 2
- **AND** Calgar takes 1.5 runs (3 shards) on Days 3 and 4 and completes on Day 4, not on Day 2
  as it would if each goal had Onslaught to itself

#### Scenario: Leftover runs pass to the next goal

- **GIVEN** the Kharn goal above needs 8 shards instead of 12
- **WHEN** the plan is computed
- **THEN** on Day 2 Kharn takes 0.5 runs (2 shards) and completes, and Calgar takes the remaining
  1 run (2 shards) that day

#### Scenario: Mythic shards share the pool after the regular shards

- **GIVEN** a Kharn Ascension goal with only Onslaught selected, needing 6 regular shards at 4 per
  run and 2 Mythic shards at 1 per run, at 1.5 runs per day
- **WHEN** the plan is computed
- **THEN** Day 1 spends 1.5 runs on the 6 regular shards, Days 2 and 3 spend 1.5 and 0.5 runs on
  the Mythic shards, and the goal completes on Day 3

### Requirement: Onslaught supplies a locked unit only after its Unlock goal

A unit that is not in the player's roster SHALL get no Onslaught supply before it is unlocked, in every estimate consumer (Today, Schedule, Goals/Insights, per-project estimates, the Legendary Event plan wizard). Its Ascension goal's Onslaught supply, regular and Mythic, SHALL start on the day after the plan's Unlock goal for that unit is done, and SHALL NOT start on Day 1. An Unlock goal with nothing left to farm SHALL let the supply start on Day 2. Until then the unit SHALL take no runs from the shared pool, so they go to the next goal in priority order.

Onslaught SHALL supply nothing, and count no tokens, when nothing dates the unlock: the plan has no Unlock goal for the unit, that goal cannot be finished, or the unit is a Machine of War. A goal waiting for an Unlock goal that is left out of the plan's completion date SHALL be left out with it.

The goal-creation preview of a combined Unlock and Ascension goal SHALL hold a character's Onslaught supply back the same way, by the unlock's own estimate.

Assumptions:

- Onslaught pays shards only to the unit deployed, and only an owned unit can be deployed.
- The player unlocks the unit on the day its last shard is farmed.
- A Machine of War's unlock cost is not in the catalog.

Worked example: Kharn is locked. His Unlock goal (priority 1) needs 10 shards at 5 a day from a shop, so it is done on Day 2. His Ascension goal (priority 2) needs 6 shards at 4 per run, and owned Calgar's (priority 3) 9 shards at 2 per run, at 1.5 runs per day. Days 1 and 2 give Calgar 1.5 runs (3 shards) each. Day 3 gives Kharn 1.5 runs (1.5 × 4 = 6 shards), which completes his goal. Day 4 gives Calgar his last 3 shards.

#### Scenario: Tokens go to the next goal until the unlock

- **GIVEN** the worked example's goals
- **WHEN** the plan is computed
- **THEN** Calgar has the Onslaught runs of Days 1, 2 and 4, and Kharn those of Day 3

#### Scenario: Locked character without an Unlock goal

- **GIVEN** an Ascension goal with Onslaught selected for a locked character, and no Unlock goal for it
- **WHEN** the user opens Raids
- **THEN** no day has an Onslaught run for that character, and the next goal gets the runs

#### Scenario: Every unlock shard is owned

- **GIVEN** a locked character with all its unlock shards, an Unlock goal and an Ascension goal with Onslaught selected
- **WHEN** the plan is computed
- **THEN** Day 1 has no Onslaught run for it, and its runs start on Day 2

#### Scenario: The Unlock goal cannot be finished

- **GIVEN** the Unlock goal's shards have no source
- **WHEN** the plan is computed
- **THEN** the character gets no Onslaught run, and its Ascension goal is blocked when Onslaught was its only source

### Requirement: A goal with campaigns off leaves the unit's nodes to its other goals

When two goals need the same character's shards and only one of them has the Campaign source selected, the system SHALL farm that character's campaign nodes for the goal that selected them, whichever goal ranks first, and SHALL NOT raid for the other one. Combine goals pools both goals' shards and SHALL farm the pool at the selecting goal's nodes.

#### Scenario: Unlock by campaign, ascend by Onslaught

- **GIVEN** a locked character's Unlock goal with the Campaign source and its Ascension goal with only Onslaught
- **WHEN** the plan is computed
- **THEN** the Unlock goal is raided for and gets a date, and no raid is credited to the Ascension goal
