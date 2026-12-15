## Why

REQ-307 / apps#1106: on the Lysander LRE, Run status read "Next: [L★5] · 175 shards short at the end of the run" for a Legendary 4★ unit with 5 shards. The figures were right (5★ costs 180), but the step badge's star count "5" sat right before the shard figures, so it read as "5 + 175 shards" and looked like the planner wanted 185.

## What Changes

- Run status (and the what-if panel, which shares the line) names the next step's own shard cost after its badge: "Next: [L★5] (costs 180 ◆) · 175 ◆ short at the end of the run", and "then [step] (costs C ◆), …" for the step after one reached this run.
- The token shortfall variant drops its "(S shards)" parenthesis for ", S shards short" so the line has one parenthesis.
- en/de/fr/es strings updated.

## Impact

- `apps/web` Run status view model (`stepShards` on the goal) and `GoalLine`; `legendaryEvents` locale strings.
