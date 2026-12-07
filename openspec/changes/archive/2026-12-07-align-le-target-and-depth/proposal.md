## Why

Severyn's V1 vs V2 Lysander check (triage row 15) found V2 numbers that disagree with each other: the Run status card aims 4 stars at 14,250 points while the plan wizard and the token plan aim at 14,500; the wizard's Teams step plans "γ · No Bolter" to battle 14 while the event board says battle 14 is out of reach; the wizard's summary says "+224 spare" next to the 5 stars card's "+394 spare with upgrades"; the Run forecast says "By the end of run 3: 16,276 points" when run 3 plays no token; and the wizard's Assumptions show a Done run 1 as "0 of 10 done · Plan to complete 10".

## What Changes

- The Run status outlook (synced, run known) counts future runs' missions, bundle and close shards only through the run its Now / End of run table forecasts.
- The wizard's Teams step says a team's depth on the synced roster when the ticked upgrades deepen it (the cause of the No Bolter and Melee mismatches: Snotflogga's ticked Diamond III, ready Dec 9).
- The Target step and plan summary say what their spare and short figures count (the plan's teams, every recommended upgrade, the ticked upgrades).
- The Run forecast header says when its last run plays no token.
- A Done run shows a note instead of its run inputs.

## Capabilities

### Modified Capabilities

- `legendary-event-reward-projection`: the Run status outlook counts inputs only through the forecast run.
- `legendary-event-plan-wizard`: Teams step synced depth line; spare and short copy.
- `legendary-event-run-forecast`: header note when the last run plays no tokens.
- `legendary-event-run-inputs`: Done runs show no inputs.

## Impact

- `apps/web`: `pages/legendary-events` (Run status outlook view model, wizard Teams step, plan summary), `features/legendary-event-tokens` (Run forecast header), `features/legendary-event-plan` (run inputs form), copy in every locale. No API change.
