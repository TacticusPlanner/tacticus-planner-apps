## Why

In the legendary event plan wizard, when the chosen target is out of reach, Recommended upgrades can list only a couple of upgrades and still end thousands of points short, with no word on why the list stopped or why it doesn't suggest more (UserJot: [LRE plan: show what it would take when my target is out of reach](https://tacticusplanner.userjot.com/feedback/p/lre-plan-show-what-it-would-take-when-my-target-is-out-of), REQ-258, issue #931). The usual cause: ready dates queue, so after a few upgrades every further one would only be ready after the last run starts.

This is part 1 of #931 (the clearer message). "Plan anyway" for out-of-reach targets comes later.

## What Changes

- The upgrade search reports why it stopped: the target was reached, the 12-upgrade cap, or no candidate scored. In that last case it counts the candidate units whose steps would be ready too late for the horizon run, those whose farming time can't be estimated, and those that add no points.
- The search drops steps ready after the horizon run starts as too late (they gained nothing at the horizon before, so the recommendations are unchanged).
- Once the search is over and even every recommendation leaves the points target out of reach, the Upgrades step says why under the verdict: "The list stops here: N more units' upgrades wouldn't be ready in time for run R. Ready dates add up, because the goals are farmed one after another.", "Farming time can't be estimated for N more units' upgrades, so they're left out.", "No other upgrade adds points by the end of run R." or "The list stops at 12 upgrades, the most one plan recommends."
- Copy in every locale.

## Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`: the Upgrades step says why the list stops short of the target.

## Impact

- `apps/web`: `pages/legendary-events` plan wizard (`plan-upgrades.ts`, `use-plan-draft.ts`, `upgrades-step.model.ts`, `upgrades-step.tsx`) and `legendaryEvents` copy. No API change.
