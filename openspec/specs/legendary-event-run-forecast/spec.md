# legendary-event-run-forecast Specification

## Purpose

Defines how the planner counts the tokens a Legendary Event's remaining runs supply, spends the token plan across them, and forecasts each run's ending points, currency, chests, shards and next ascension step, and how the forecast is shown on the event page.

## Requirements

### Requirement: Token supply per run

The planner SHALL count, for each run 1–3, the tokens still to come:

- **Run states.** With the event active, runs before the resolved current run are **Done** and supply nothing, the current run is **Now**, and later runs are **Planned**. With the event upcoming, the runs that have ended (`legendary-event-run-resolution`) are Done and every later run is Planned; the first Planned run is labelled **Next**. When the run is unknown the supply is one **Next** run with the Planned token count and no other run. An archived event, or one whose three runs have all ended, has no forecast.
- **Now.** Free tokens = the synced bucket's `current`, + the regeneration ticks that land before the run's end: one at the next token instant (the instant the chunk was observed + `nextTokenInSeconds`) and then one every `regenDelayInSeconds`, i.e. max(0, ⌈(run end − 1 minute − next token instant) ÷ `regenDelayInSeconds`⌉). A tick at the run's end, or within its last minute, arrives as the run ends and SHALL NOT be counted, as in a full run (7 × 8 − 1 ticks). When the bucket is null, the ticks are counted the same way from now, the first one 10,800 s after now (V1 counted a tick at the run's end here; V2 does not). Ad tokens = ⌊(run end − now − 1 ms) ÷ 1 day⌋, + 1 for today's ad unless `hasUsedAdForExtraTokenToday` is true and was observed in the same run day as now (run days count back from the run's end; a flag observed in an earlier run day is yesterday's ad, so today's still counts). When today's ad counts, the run's tokens line SHALL add "Includes today's ad token, not watched yet". Bonus-delivery tokens = 6 when the run's premium track is planned (stored premium missions > 0 with Show paid options on) and not already bought (synced `extraCurrencyPerPayout` not > 0); else 0.
- **Planned.** 61 free + 7 ad tokens, + 6 bonus-delivery tokens when that run's stored premium missions > 0 and Show paid options is on.

Assumptions:

- A run lasts 7 days (`LEGENDARY_EVENT_RUN_DURATION_MS`); a full run regenerates 61 free tokens (one every 3 hours, 7 × 8 − 1, plus 6 extra) and offers one ad token a day (7).
- Buying the premium track (bonus delivery) for a run grants 6 tokens in that run.
- Tokens are spent as they arrive, so the bucket's `max` never caps the supply.
- The regeneration delay is the synced `regenDelayInSeconds`; this projects the synced figures forward and never replaces them in Run status.
- Between runs the game sends no run number; the ended runs come from the run schedule (`legendary-event-run-resolution`).

#### Scenario: Worked supply, Uthar run 2

- **GIVEN** `votanUthar` active in run 2 with 76 hours left, the chunk observed now with `currentEventTokens` `{ current: 3, max: 12, nextTokenInSeconds: 5400, regenDelayInSeconds: 10800 }`, `hasUsedAdForExtraTokenToday` false, `extraCurrencyPerPayout` null, and no premium missions stored for runs 2 and 3
- **WHEN** the supply is counted
- **THEN** run 1 is Done; run 2 (Now) has 3 + 1 + ⌊(76 h − 1.5 h) ÷ 3 h⌋ = 3 + 1 + 24 = 28 free tokens and ⌊(76 h − 1 ms) ÷ 24 h⌋ + 1 = 3 + 1 = 4 ad tokens, 32 in all; run 3 (Planned) has 61 + 7 = 68

#### Scenario: Premium planned for the current run

- **GIVEN** the same state, Show paid options on, and run 2 stores 10 premium missions while `extraCurrencyPerPayout` is null
- **WHEN** the supply is counted
- **THEN** run 2 has 32 + 6 = 38 tokens

#### Scenario: Premium already bought

- **GIVEN** run 2 stores premium missions and the synced `extraCurrencyPerPayout` is 15
- **WHEN** the supply is counted
- **THEN** run 2 has no bonus-delivery tokens added (they are already in the synced bucket)

#### Scenario: Upcoming event

- **GIVEN** Uthar is upcoming, its schedule lists the starts of runs 1 and 2 (both ended) and the synced `currentEventRun` is null
- **WHEN** the supply is counted
- **THEN** runs 1 and 2 are Done and run 3 is Next with 68 tokens

#### Scenario: Unknown run

- **GIVEN** an upcoming event with an empty schedule, a synced entry with progress and a null `currentEventRun`
- **WHEN** the supply is counted
- **THEN** it is one Next run with 68 tokens and no Done or later run

#### Scenario: A token that arrives as the run ends is not counted

- **GIVEN** the current run ends in 6.5 hours, the synced bucket has `current` 0, `nextTokenInSeconds` 1800 and `regenDelayInSeconds` 10800, observed now
- **WHEN** the supply is counted
- **THEN** the Now run has 2 free tokens (at 0.5 h and 3.5 h); the token due at 6.5 h arrives as the run ends and is not counted, nor is one due in the run's last minute

### Requirement: Run-by-run forecast from the token plan

The planner SHALL spend the token plan's tokens in order across the runs that are not Done, each run taking up to its supply, and SHALL carry, from the synced base (points P, currency in hand C, chests claimed K, shards S, as in the reward projection; zeros without a synced entry), per run in order:

- points += the points of the tokens the run uses;
- currency += for each points milestone of the event's `rewards.pointsMilestones` crossed in the run, `engramPayout` + the run's payout bonus (Now: synced `extraCurrencyPerPayout` when > 0, else 15 when the premium track is planned for it; Planned: 15 when its stored premium missions > 0); for Planned runs only, + (regular + premium missions) × (25, + 15 with premium missions) + the bundle (300, + 15 with premium missions) when bought, with paid inputs read as 0 when Show paid options is off;
- chests: while the next chest's `engramCost` ≤ currency, open it (currency −= its cost, shards += `shardsPerChest`);
- shards += the run's stored Oh So Close shards (Planned runs only, paid options on);
- the **next step** is the first cumulative ascension threshold above the shards, counted from the event unit's next step as in `legendary-event-reward-projection` (steps in order: unlock, + four stars, + five stars, + blue star, + mythic, + two blue stars), with the shards still missing; "every step reached" when none;
- an **Oh So Close hint** when 0 < shards missing ≤ 75: its blackstone price is 500 + 100 per shard for Unlock, 500 + 50 per shard for later steps;
- **past the last step**, once every step is reached by the run's end: the chests the forecast opened while every step was already reached (counted from the first run, so a later run's figure includes earlier runs'), and the shards held above the last step's cumulative threshold (all shards held when the unit is already at two blue stars). A chest that crosses the threshold is not counted as past it, but its shards above the threshold are.

Each run reports: tokens available, tokens the plan uses, tokens left over, points earned and ending points, currency earned and ending currency, chests opened and the total claimed, ending shards, the steps reached in the run, the next step with shards missing, what the plan adds past the last step, and the hint. All figures are in event units (tokens, points, currency, chests, shards), anchored to current synced progress, the plan's current teams and depths, and the stored run inputs.

Assumptions:

- Inputs for the current and earlier runs are already in the synced currency, chests and shards (as in the reward projection) and are not added again.
- Every chest is opened as soon as currency covers it, in ladder order; currency carries across runs.
- A token earns exactly its planned points; tokens beyond the plan earn nothing.
- Oh So Close shards are entered by the user per run; the hint only reports the price, it never buys.

#### Scenario: Worked forecast on Uthar

- **GIVEN** the worked token plan (6 tokens, 1,136 points from 5,000) and the worked supply (run 2: 32, run 3: 68), the event unit not in the synced roster, synced C 120, K 10, S 250, `votanUthar`'s ladder (chests 11, 12, 13, 14 cost 260, 280, 300, 320; milestone 13 at 5,500 pays 85, milestone 14 at 6,000 pays 90), unlock 400, and Stage 3's run 3 inputs (10 regular missions, bundle bought, no premium, no Oh So Close shards) with Show paid options on
- **WHEN** the forecast is computed
- **THEN** run 2 uses 6 of 32 tokens (26 left over), earns 1,136 points to 6,136, crosses milestones 13 and 14 (+85 and +90, no bonus) for 295 currency, opens chest 11 (260; 35 left), ends with 11 chests and 275 shards, next step Unlock with 125 shards missing and no Oh So Close hint (125 > 75)
- **AND** run 3 uses 0 of 68 tokens (68 left over), earns 0 points (6,136), gains 10 × 25 = 250 from missions and 300 from the bundle (585 in hand), opens chest 12 (280; 305 left) and chest 13 (300; 5 left), ends with 13 chests and 325 shards, next step Unlock with 75 shards missing and an Oh So Close hint of 500 + 75 × 100 = 8,000 blackstone

#### Scenario: Chests and shards past two blue stars

- **GIVEN** `votanUthar` (unlock 400, four stars 120, five stars 180, blue star 200, mythic 250, two blue stars 150: 1,300 shards from Unlock; 25 shards per chest), the event unit not in the synced roster, synced K 10, S 1,250 and C 840, no tokens and no run inputs
- **WHEN** the forecast is computed
- **THEN** run 2 opens chests 11 (260), 12 (280) and 13 (300): shards go 1,250 → 1,275 → 1,300 (two blue stars) → 1,325
- **AND** run 2 reports every step reached, 1 chest past the last step (chest 13) and 1,325 − 1,300 = 25 shards past it; run 3 opens nothing and reports the same 1 chest and 25 shards

#### Scenario: Shards past the last step that a chest crosses

- **GIVEN** the same event with the event unit at `Legendary:RedThreeStars` (next step four stars: 120 + 180 + 200 + 250 + 150 = 900 shards), synced S 885 and C 840
- **WHEN** the forecast is computed
- **THEN** chest 11 takes the shards to 910 (every step reached, not counted as past it), chests 12 and 13 to 960
- **AND** run 2 reports 2 chests and 960 − 900 = 60 shards past the last step

#### Scenario: Oh So Close hint

- **GIVEN** a run ends with 340 shards on an event whose unlock is 400
- **WHEN** the forecast is computed
- **THEN** that run's hint offers 60 shards for 500 + 60 × 100 = 6,500 blackstone

#### Scenario: Plan longer than the run

- **GIVEN** a plan of 40 tokens and a Now run with 32 tokens
- **WHEN** the forecast is computed
- **THEN** the Now run uses 32 tokens and 0 are left over; the next run starts with token 33

#### Scenario: Paid options off

- **GIVEN** run 3 stores premium missions and the bundle while Show paid options is off
- **WHEN** the forecast is computed
- **THEN** run 3 has no bonus-delivery tokens, no payout bonus, no premium mission or bundle currency, and no Oh So Close shards

#### Scenario: V1 parity

- **GIVEN** the cases of V1 `le-round-outcome-forecast.service.spec.ts` and `le-token-service.spec.ts` translated to V2 inputs
- **WHEN** supply and forecast are computed
- **THEN** each figure equals V1's, except where a design deviation (design D3) is pinned by its own case

### Requirement: Run forecast section

The Plan tab SHALL open with a **Run forecast** section above the Upgrade impact and the Token plan, headed like the other sections (a level-2 heading with an info button holding what the forecast counts) and always shown, its description line the last forecast run's outcome ("By the end of run 3: 6,136 points · Unlock 75 shards short", or "By the end of run 3: 6,136 points · every reward step reached · 2 chests past Two blue stars (+50 shards)" once every step is reached, the part past the last step only when it has chests or shards). Its card SHALL show one block per run 1–3 with its state (Done, Now, Next, Planned) as a badge; every block opens with **figure tiles**, each with its game icon, the number large and a short name under it: a full-width tokens tile ("6" over "of 32 tokens planned", with a bar of the tokens used of the supply, then the supply split ("28 free + 4 ad", with "+ B bonus delivery" when non-zero; omitted when every token is free) with "N left over" when non-zero and the unwatched-ad note when today's ad counts; a Done block has no tokens tile), then Points, Shards and Chests at the end of the run, Points and Chests with what the run adds beside the number ("+1,136"). A Done block shows its title, state and tiles only. Other blocks then show only what the tiles do not: the reward steps reached as gold chips (the step's rarity and stars) followed by the next step ("Next: <step> · S shards short", or "Every reward step reached", followed by " · N chests past Two blue stars (+S shards)" when the forecast has chests or shards past the last step); the currency line with the event's own currency icon, or a generic coin where the game files have none ("+175 currency earned, 35 left after chests"); and the Oh So Close hint when present; and, signed in, that run's inputs (`legendary-event-run-inputs`: missions, packs) edited in place. When any run has tokens left over and the plan is shorter than the supply, a warning callout under the runs SHALL say "N tokens with nothing to play: add a team or raise a depth to use them" with a **Go to Teams** button that opens the first lane with points left. The forecast SHALL recompute when a run's inputs save. With an empty plan the forecast SHALL still render (inputs alone can open chests). While supply inputs load the section SHALL show a skeleton; when the event's catalog record failed to load it SHALL be hidden with the Run status card's failure note.

On the run tab the Run status card SHALL show every fact once (with synced values; otherwise its usual loading, unavailable and no-entry states): "Event N of 3"; the token line ("0/12 tokens, next in 7 min") with, under it, the Now run's supply (else the Next run's) as "T left this run", plus "A from ads", "B bonus delivery" and "U with nothing to play" when non-zero (U only when the plan plays some of the run's tokens), and the unwatched-ad note; two tiles, Points and Shards, under a caption "Now → End of run R" ("End of next run" for an unknown run), each with its synced value large and under it the forecast's ending value and what the run adds ("→ 12,508 +95"), the run's currency ("+300 earned", what is left after chests) in the caption's "i" and no currency or chests tile; the next points milestone; one character step line, where C is the shards the step takes on its own so its star count is not read as a shard count (REQ-307): "<step> at token N this run · then <next step> (costs C shards), S shards short" when a planned token of this run reaches a step, with " · counts on A ad tokens" (or "counts on bonus delivery", or "counts on A ad tokens and bonus delivery") right after "this run" when that token comes after the run's free tokens, and "then <next step> (costs C shards), T tokens short this run, S shards short" when the next step has a token shortfall (see "Tokens short of the next step"); else "Next: <step> (costs C shards) · S shards short at the end of the run", with "· reached at token N (run R)" when a later run's token reaches it, or, when the step has a token shortfall, "Next: <step> (costs C shards) · T tokens short this run" with the shards and the later token on a second, muted line ("S shards short at the end of the run · reached at token N (run R)"); the token shortfall adds " · watching the daily ads covers it", " · bonus delivery covers it" or " · the daily ads and bonus delivery cover it" when the tokens the supply leaves out cover it; or "Every reward step reached"; once every step is reached by the end of the run, the line SHALL add " · N chests past Two blue stars (+S shards)" from the run's forecast when it has chests or shards past the last step; the Oh So Close hint when present, as an amber callout; and the run's Close the gap section. Without a forecast the tiles SHALL show only the synced value and there is no step line. On Overview the Run status card SHALL show the same token lines, tiles and step line, followed by a compact Reward outlook headed "To reach <step>" without its own shards line (hidden once every step is reached); the run tab shows no Reward outlook.

#### Scenario: Run status on the run tab

- **GIVEN** one token left in run 1, 12,413 points, 160 currency, 15 chests and 375 shards, and a plan whose token reaches milestone 27 and Unlock
- **WHEN** the run tab renders
- **THEN** Run status shows "1 left this run", the tiles Points 12,413 → 12,508 +95 and Shards 375 → 400 +25 under "Now → End of run 1", no currency or chests tile (the caption's "i" names 300 currency earned and 110 left after chests), "Next milestone: 87 points to milestone 27 (+300 currency)" and "Unlock at token 1 this run · then 4 stars (costs 120 shards), 120 shards short", with no Reward outlook

#### Scenario: Run status names the token shortfall

- **GIVEN** the Now run ends short of Unlock by 25 shards, a later run's token 4 reaches it, the plan has tokens left to play, and 3 more tokens this run would reach it while Show paid options is on and bonus delivery is neither planned nor bought
- **WHEN** the run tab renders
- **THEN** the step line reads "Next: Unlock (costs 400 shards) · 3 tokens short this run · bonus delivery covers it" over "25 shards short at the end of the run · reached at token 4 (run 2)"

#### Scenario: A step this run that counts on ad and bonus delivery tokens

- **GIVEN** the Now run supplies 2 free, 2 ad and 6 bonus delivery tokens, and its 6th planned token reaches Unlock
- **WHEN** the run tab renders
- **THEN** the step line reads "Unlock at token 6 this run · counts on 2 ad tokens and bonus delivery · then 4 stars (costs 120 shards), 120 shards short"

#### Scenario: Stale ad flag

- **GIVEN** the worked example with `hasUsedAdForExtraTokenToday` true observed 21 hours ago (the run day before)
- **WHEN** the supply is computed
- **THEN** the Now run counts 4 ad tokens, today's included

#### Scenario: Forecast header on the worked example

- **WHEN** the Plan tab renders the worked forecast
- **THEN** the section's description line reads "By the end of run 3: 6,136 points · Unlock 75 shards short"

#### Scenario: Run block lines on the worked example

- **WHEN** the Plan tab renders the worked forecast
- **THEN** run 2's block shows the tiles 6 of 32 tokens planned (with "28 free + 4 ad · 26 left over"), 6,136 points +1,136, 275 shards and 11 chests +1, then "Next: Unlock · 125 shards short" and "+175 currency earned, 35 left after chests", without repeating the tiles' totals

#### Scenario: Leftover tokens line

- **WHEN** the Plan tab renders the worked forecast
- **THEN** a warning callout reads "94 tokens with nothing to play: add a team or raise a depth to use them" and its Go to Teams button opens Alpha's Teams section

#### Scenario: Desktop layout

- **WHEN** the forecast renders at or above 768px
- **THEN** the three run blocks sit side by side in run order, each in its own box, the Now block (else the Next block) outlined in the primary colour

#### Scenario: Mobile layout

- **WHEN** the forecast renders below 768px
- **THEN** a run switch (Run 1, Run 2, Run 3) above the card shows one run at a time, starting on the Now (else the Next) run, with no horizontal scroll

#### Scenario: Run status names the next step's shard cost

- **GIVEN** the event unit is Legendary 4 stars with 5 shards and the plan reaches no step by the end of the Now run
- **WHEN** the run tab renders
- **THEN** the step line reads "Next: Legendary 5 stars (costs 180 shards) · 175 shards short at the end of the run", the step drawn as its rarity and stars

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

### Requirement: Tokens short of the next step

For the Now run (else the Next run) whose forecast ends short of its next reward step, the planner SHALL count the fewest extra tokens that run would need to reach that step, each extra token playing the plan's next token (the plan's later tokens move into this run). It SHALL report no shortfall when the run reaches the step, when the run has tokens left over, when the plan runs out of tokens before the step, without a forecast, or in the 1-click plan. Each run's supply SHALL also count what it leaves out: the ad tokens while Watch daily ads is off (the Now run's days left, plus today's unless watched; 7 for a Planned run), and 6 bonus delivery tokens while Show paid options is on and the run's premium track is neither planned nor (for the Now run) bought. The shortfall is covered by the ads when those ad tokens alone are enough, else by bonus delivery when those 6 are enough, else by both when together they are enough; otherwise it is not covered. Paid tokens are only ever bonus delivery: the game sells no other event tokens.

#### Scenario: Fewest extra tokens

- **GIVEN** Uthar run 2 (Now) with 4 tokens, 5,000 points, 120 currency, 10 chests claimed, 250 shards, and a plan of 60 tokens of 300 points each
- **WHEN** the shortfall is counted
- **THEN** it is the smallest T such that run 2 with 4 + T tokens ends with Unlock reached, and run 2 with 4 + T − 1 tokens does not

#### Scenario: The plan runs out first

- **GIVEN** the same run with a plan of only 6 tokens
- **WHEN** the shortfall is counted
- **THEN** there is none, and the step line keeps its shards wording

#### Scenario: Ads left out cover it

- **GIVEN** Watch daily ads is off and the shortfall is no more than the run's ad tokens left
- **WHEN** Run status renders
- **THEN** the shortfall adds "watching the daily ads covers it"

### Requirement: The forecast header says when the last run plays no tokens

When the last run of a known run forecast uses no token and is not Done, the Run forecast header SHALL end with "· no tokens planned in run N", so its points read as the earlier runs'.

#### Scenario: Run 3 plays nothing

- **GIVEN** the token plan spends every planned token in run 2
- **WHEN** the Run forecast header renders
- **THEN** it reads "By the end of run 3: 16,276 points · Blue star 200 shards short · no tokens planned in run 3"

#### Scenario: Run status without a plan

- **GIVEN** an active event in run 2 with synced progress and no teams planned
- **WHEN** the Overview renders
- **THEN** the Run status card shows the Now values and, in place of an End of run 2 column with no gain, the line "No plan yet, so nothing is forecast for run 2." with a Plan this event link

### Requirement: Close the gap never retries a team a Stop here ended

Close the gap SHALL NOT offer a team the battle right after its depth when a Stop here ended it before that battle this run (the Next token card's Stop here or Try another team, or a grid whole-battle Stop here) and its stored depth is still the one that action set, whether or not any cell was marked. The device remembers these depths per event, run, lane and battle. A depth lowered by hand still gets its push.

#### Scenario: Card Stop here with another team reaching the battle

- **GIVEN** Melee stopped on Alpha battle 3 from the Next token card while another Alpha team reaches battle 3, so no cell was marked and Melee's depth is 2 below its estimate of 5
- **WHEN** the run is short of its next step and Close the gap lists its pushes
- **THEN** no push offers Melee "one more battle" on Alpha battle 3

#### Scenario: Depth lowered by hand

- **GIVEN** Melee's depth lowered to 2 with the team card's stepper, below its estimate of 5
- **WHEN** Close the gap lists its pushes
- **THEN** it still offers "Melee · one more battle" on Alpha battle 3
