## Why

Game update 1.45 reworked Hero Release Events: parallel mission chains instead of one 20-mission chain, crates with fixed shards, a premium pass and Battle Pass missions that pay event currency. The HRE tab can't show a 1.45 event (it shows a "mission chains coming" note), and Reszan's event on December 27 is the first in the new format. Fixed shards make the payoff exact, so the tab can answer the question players ask most (video breakdowns and wiki tables): which tier does the hero reach for my points, rank and spend, and how many points does the next tier need. Plan: "HRE planner rework brainstorm" doc, Build plan step 2 (ideas B4, B5, P1, R1, R2, T1, O1, X1).

Companion change: `hre-mission-chains` in `tacticus-planner-api` (served `chains`, `battlePass`, `trackingEventNumber`, chest `rewards`). That half applies first.

## What Changes

- A 1.45 event (served with `chains`) gets its own layout on the Dailies > HRE tab: a payoff card, points needed per tier, a "today" card and a collapsed My progress section. Pre-1.45 events keep today's tracker.
- Payoff card: spend preset (Free, Light: premium pass and week 1 Bonus Delivery, Heavy: every pass, delivery and currency bundle), rank bracket (Top 1, 100, 1,000, 10,000, 25,000, Outside), points (projected while running); out: currency by source, crates opened, shards, the tier reached.
- Points needed per tier: for each tier from unlock to Legendary blue star, the end-of-event points the chosen preset and bracket need, or "not reachable".
- Today card: the next crate and the currency still needed for it, each chain's next mission.
- My progress: per-chain "missions done" steppers, crates opened and currency held, saved per event; they feed the today card. The payoff projects the end of the event, so it counts every free chain mission.
- The upcoming event opens by default when none runs, with the payoff in plan mode.
- The presets use fixed offer amounts (pass 180 + 30 a day, Bonus Delivery +10 per payout as an estimate, the 750 bundle). Reading them from the `offers` dataset and linking Library > Offers wait for that page (tacticus-planner-api#356, apps#1129).
- Analytics: preset and bracket chosen, chain stepper used, payoff viewed by event state.

## Capabilities

### New Capabilities

- `hre-payoff`: the 1.45 payoff projection, presets, rank brackets, points needed per tier, today card and chain progress.

## Impact

- `packages/game-catalog`: `hre` schema gains `chains`, `battlePass`, `trackingEventNumber`, chest `rewards`.
- `apps/web`: `entities/hre-mission` (payoff model), `features/hre-missions` (cards), `pages/dailies` HRE page, `hre` locales (4), analytics events.
