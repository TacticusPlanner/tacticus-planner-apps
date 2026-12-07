## MODIFIED Requirements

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
