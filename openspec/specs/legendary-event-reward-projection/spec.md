# legendary-event-reward-projection Specification

## Purpose

Defines how the planner projects, from synced progress, the event's reward ladder and the user's run inputs, the next ascension step of a Legendary Event's unit and what it takes to reach it (chests, currency, points), and how that outlook is shown on the Run status card.

## Requirements

### Requirement: Reward projection from synced progress, the event ladder and future run inputs

The planner SHALL compute one reward projection per event with these figures, all anchored to the account's current synced state:

- **Base**: synced `currentPoints` P, `currentCurrency` C, chests claimed K (`currentClaimedChestIndex`, −1 read as 0; until every step is reached K is capped at ⌊(shards of the steps before the unit's next step + S) ÷ `shardsPerChest`⌋, since every chest grants `shardsPerChest` shards and the steps already reached spent theirs; the synced index can be too high, such as another event's count while that event is live) and `currentShards` S; all zero when the account has no synced entry for the event.
- **Future runs**: the runs that have not started, from the resolved run (`legendary-event-run-resolution`): runs after the run in progress while a run is active, runs from the next run onward between runs, all three runs when no synced entry exists, none when every run has ended, and none when the run is unknown. Only future runs' inputs count. With Show paid options off, premium missions, bundle and Oh So Close shards count as 0.
- **Future mission currency**: per future run, (regular + premium missions) × (25, plus 15 when that run has premium missions > 0). **Future bundle currency**: per future run with the bundle bought, 300, plus 15 when that run has premium missions > 0.
- **Goal**: the first cumulative ascension threshold above S + future Oh So Close shards, counted from the event unit's next step. The steps in order are `unlock` (reaching `Legendary:RedThreeStars`), `fourStars` (`Legendary:RedFourStars`), `fiveStars` (`Legendary:RedFiveStars`), `blueStar` (`Legendary:OneBlueStar`), `mythic` (`Mythic:OneBlueStar`) and `twoBlueStars` (`Mythic:TwoBlueStars`). The **next step** is the first step whose state is later than the unit's synced `progressionIndex`, and `unlock` when the unit is not in the roster; "every step reached" when none.
- **Chests to go** = max(0, ⌈(goal threshold − S − future Oh So Close shards) ÷ `shardsPerChest`⌉); **chests required** = K + chests to go. When required exceeds the event's chest count the goal is "not reachable this event", and no currency, points or battles-per-lane figures are produced (the ladder has no cost for chests beyond its last). When every step is reached, no chest, currency or points figures are produced; instead the projection reports the **chests left on the ladder** = max(0, the event's chest count − K) and the shards they would give (× `shardsPerChest`).
- For a reachable goal, **currency required** = sum of `engramCost` of chests 1..required; **collected** = sum of costs of chests 1..K + C; **currency from points** = required − collected − future mission currency − future bundle currency.
- **Per-payout bonus** = synced `extraCurrencyPerPayout` when greater than 0; else 15 when the current run's stored premium missions > 0 and paid options are on; else 0.
- **Points target**: when currency from points ≤ 0, "enough currency now" if the collected currency alone covers currency required, else "covered by later runs" with the currency still short today (currency required − collected); otherwise the first `pointsMilestones` entry above P at which the running total of (`engramPayout` + bonus) over the milestones above P reaches currency from points. When the ladder ends first, "points alone can't cover it" with the currency still missing. **Points to go** = target `cumulativePoints` − P.
- **Average battles per lane** = target `cumulativePoints` ÷ 3 ÷ 500, to one decimal.

Every figure is in the event's own units: shards for the goal, chests, currency, and points. The projection is anchored to current synced progress and the user's inputs, never to a goal target.

Assumptions:

- A regular or premium mission pays 25 currency, plus 15 when the run's premium track is bought (V1 `LeProgressService`).
- The bundle pays 300 currency, plus 15 when the run's premium track is bought.
- With the premium track active, each points milestone payout carries the synced `extraCurrencyPerPayout` (15 in V1).
- Chests are opened in ladder order, each awards `shardsPerChest` shards, and currency carries across the three runs.
- The event's shards add to the unit's own progression from its current step, so an unlocked unit's next step costs its `fourStars` shards (V1's `getNextAscensionMilestoneIndex`); shards the unit holds from other sources do not change the step costs.
- Synced currency, chests and shards already include everything paid out in runs that have started, so those runs' inputs are not added again.
- A battle is worth 500 points on average for the "battles per lane" figure (V1's constant); three lanes are played.

#### Scenario: Worked example on Uthar, no paid options

- **GIVEN** `votanUthar`'s ladder (chests 1–16 cost 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340, 350; milestones 13–22 at 5,500…10,000 points paying 85, 90, 95, 100, 110, 120, 140, 160, 180, 200; `shardsPerChest` 25; unlock 400), a synced entry in run 2 with P 5,000, C 120, K 10, S 250 and no `extraCurrencyPerPayout`, run inputs run 1 `10, 0, off, 0`, run 2 `6, 0, off, 0`, run 3 `10, 0, bundle on, 0`, the event unit not in the synced roster, and Show paid options on
- **WHEN** the projection is computed
- **THEN** the future run is run 3 only: mission currency 10 × 25 = 250, bundle 300
- **AND** the goal is unlock (400 > 250 shards), chests to go = ⌈(400 − 250) ÷ 25⌉ = 6, chests required = 10 + 6 = 16
- **AND** currency required = 3,350, collected = 1,500 + 120 = 1,620, currency from points = 3,350 − 1,620 − 250 − 300 = 1,180
- **AND** the running payouts from milestone 13 are 85, 175, 270, 370, 480, 600, 740, 900, 1,080, 1,280, so the target is milestone 22 at 10,000 points, points to go 5,000, and average battles per lane 10,000 ÷ 3 ÷ 500 = 6.7

#### Scenario: Same account with the premium track

- **GIVEN** the same state, but the synced `extraCurrencyPerPayout` is 15 and run 3 also has 10 premium missions
- **WHEN** the projection is computed
- **THEN** mission currency = (10 + 10) × 40 = 800, bundle = 315, currency from points = 3,350 − 1,620 − 800 − 315 = 615
- **AND** the running payouts with the 15 bonus are 100, 205, 315, 430, 555, 690, so the target is milestone 18 at 8,000 points, points to go 3,000, average battles per lane 5.3

#### Scenario: Runs already started are not added again

- **GIVEN** the Uthar example, but run 2 is changed to 10 regular missions with the bundle bought
- **WHEN** the projection is computed
- **THEN** every figure is unchanged, because run 2 is the current run and its payouts are already in the synced currency

#### Scenario: No synced entry

- **GIVEN** the account has no synced entry for `lostAbile` and the plan stores run 1 with 10 regular missions
- **WHEN** the projection is computed
- **THEN** the base is zero, all three runs are future runs, and run 1 contributes 250 currency

#### Scenario: Enough currency now

- **GIVEN** collected currency alone already covers the chests for the goal
- **WHEN** the projection is computed
- **THEN** the points target is "enough currency now" with 0 points to go

#### Scenario: Covered by later runs

- **GIVEN** collected currency falls 190 short of the chests for the goal, but the future runs' missions and bundles cover the rest
- **WHEN** the projection is computed
- **THEN** the points target is "covered by later runs", 190 currency short today, with 0 points to go

#### Scenario: Fewer shards held than chests claimed

- **GIVEN** `votanUthar`'s ladder, the event unit not in the synced roster, a synced entry with `currentClaimedChestIndex` 5 and S 100 (the Farsight report), and no future close shards
- **WHEN** the projection is computed
- **THEN** K is 4 (100 ÷ 25), the goal is unlock, chests to go = ⌈(400 − 100) ÷ 25⌉ = 12 and chests required = 4 + 12 = 16

#### Scenario: Owned unit with more chests than its shards account for

- **GIVEN** the event unit owned at `Legendary:RedFourStars` (`unlock` 400 and `fourStars` 120 spent), a synced entry with `currentClaimedChestIndex` 37, S 105, P 15,091 and C 165, no future inputs, and the blue star as the target (the REQ-350 report)
- **WHEN** the projection is computed
- **THEN** K is 25 ((520 + 105) ÷ 25), chests to go = ⌈(380 − 105) ÷ 25⌉ = 11 at 400 currency each, and the points target is 17,750

#### Scenario: Owned unit whose chest count fits its shards

- **GIVEN** the event unit owned at `Legendary:RedThreeStars` and a synced entry with `currentClaimedChestIndex` 17 and S 25
- **WHEN** the projection is computed
- **THEN** K is 17 ((400 + 25) ÷ 25)

#### Scenario: Every step reached

- **GIVEN** the event unit past the last step, with a synced entry with `currentClaimedChestIndex` 54 and S 0
- **WHEN** the projection is computed
- **THEN** K stays 54, because the shards spent past the last step are not known

#### Scenario: Goal beyond the chest ladder

- **GIVEN** an event with 20 chests and shards such that the next goal needs 21 chests
- **WHEN** the projection is computed
- **THEN** the goal is reported as not reachable this event, naming 21 required of 20, and no currency, points or battles-per-lane figure is produced

#### Scenario: V1 parity without run inputs

- **GIVEN** V1's Dante ladder with the event unit not in the roster, a synced state of 1,444 points, 65 currency, 2 chests claimed and 50 shards, no run inputs and no premium
- **WHEN** the projection is computed
- **THEN** the points target is 13,000, as in V1's `le-progress.service.spec.ts`
- **AND** with 12,261 points, 160 currency, 15 chests claimed and 375 shards, the target is 12,500

#### Scenario: Worked example on Uthar, unit already unlocked

- **GIVEN** `votanUthar`'s ladder (chests 1–16 as above, then chests 17–21 costing 360, 370, 380, 390, 400; milestones 29–33 at 13,500, 14,000, 14,250, 14,500 and 14,750 points paying 320, 330, 340, 350 and 355; `shardsPerChest` 25; `fourStars` 120), the event unit owned at `Legendary:RedThreeStars`, a synced entry with P 13,139, C 60, K 17, S 25, no `extraCurrencyPerPayout`, Uthar's runs 1 and 2 ended, and no run 3 inputs
- **WHEN** the projection is computed
- **THEN** the next step is `fourStars` (the unit already reached `Legendary:RedThreeStars`), threshold 120 > 25 shards, chests to go = ⌈(120 − 25) ÷ 25⌉ = 4, chests required = 17 + 4 = 21
- **AND** currency required = 5,250 (chests 1–21), collected = 3,710 (chests 1–17) + 60 = 3,770, future missions and bundles 0, currency from points = 5,250 − 3,770 = 1,480
- **AND** the running payouts from milestone 29 are 320, 650, 990, 1,340 and 1,695, so the target is milestone 33 at 14,750 points, points to go 14,750 − 13,139 = 1,611 and average battles per lane 14,750 ÷ 3 ÷ 500 = 9.8, equal to V1's "Red 4★: 14,750 points, 5,250 currency, 120 shards"

#### Scenario: Between runs, ended runs' inputs are not counted

- **GIVEN** Uthar's runs 1 and 2 ended, run inputs of 10 regular missions for run 2 and 10 for run 3, and Show paid options off
- **WHEN** the projection is computed
- **THEN** the future run is run 3 only and mission currency is 10 × 25 = 250; run 2's missions are not added again

#### Scenario: Unknown run counts no future inputs

- **GIVEN** an event with an unknown run and run inputs stored for runs 1 to 3
- **WHEN** the projection is computed
- **THEN** no future run's inputs are counted and the figures come from the synced base alone

### Requirement: The Run status card shows the reward outlook

Below its synced figures the Run status card SHALL show a **Reward outlook**: "Next: <step> · S / threshold shards" (step names translated: Unlock, 4 stars, 5 stars, Blue star, Mythic, Two blue stars); "N more chests costing X currency" (X = the cost of chests K + 1 through chests required); "N points to reach M · about B battles per lane"; and a "How this is worked out" disclosure listing, one line each, the synced base, the future mission and bundle currency, the per-payout bonus, and the note "Later runs add only the missions and bundle you plan for them; the current run's are already in your synced currency." Under the Now / End of run tiles (Overview with a synced entry) the outlook is compact: headed "To reach <step>", with "How this is worked out" as an "i" info button by that heading in place of the disclosure, without the "Next:" shards line, and hidden once every step is reached. With a synced entry and a known run, the outlook SHALL count future runs' missions, bundle and close shards only through the run the table forecasts (the run in progress, else the next run): a later run's missions can't pay for chests before that run (Lysander between runs 1 and 2: 4 stars at 14,500 points, as the plan wizard and the token plan aim, not 14,250 with run 3's missions). It SHALL show "Every reward step reached" when every step is reached, followed by "N chests left in this event · up to S more shards" when the ladder has chests left (Uthar with 10 of 54 chests claimed: "44 chests left in this event · up to 1,100 more shards"), "Not reachable this event (needs N chests, the event has M)" when beyond the chest ladder, "Enough currency for the chests now" when no points are needed and the currency in hand covers the chests, "N currency short today · your later runs' missions and bundles cover it" when no points are needed but later runs' currency is, and "Points alone can't cover it: N currency short" when beyond the points ladder. Without a synced entry it SHALL show the outlook computed from zero with a "No synced progress yet" note. While the event's catalog record is loading the outlook SHALL show a skeleton; when the catalog read failed the outlook SHALL be hidden and the card's existing failure note shown.

#### Scenario: Outlook on the Uthar example

- **WHEN** the Run status card renders the worked Uthar example between runs 2 and 3
- **THEN** it shows "Next: Unlock · 250 / 400 shards", "6 more chests costing 1,850 currency" and "5,000 points to reach 10,000 · about 6.7 battles per lane"

#### Scenario: Explanation

- **WHEN** the user opens "How this is worked out" on the Uthar example between runs 2 and 3
- **THEN** it lists 120 currency in hand and 10 chests claimed, 250 from run 3 missions, 300 from the run 3 bundle, no payout bonus, and the note about started runs

#### Scenario: Run 3's missions wait for run 3

- **GIVEN** Uthar's run 2 is in progress and run 3 plans 10 missions and the bundle
- **WHEN** the Run status card renders the outlook
- **THEN** it counts no future run's currency, so the points target is higher than between runs 2 and 3
