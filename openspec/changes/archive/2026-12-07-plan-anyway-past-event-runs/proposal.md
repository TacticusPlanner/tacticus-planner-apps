## Why

In the legendary event plan wizard, a target out of reach stops at a short list of upgrades, because every further upgrade would only be ready after the last run starts. Players asked to see what it would take anyway, so they can start farming for a later run or the event's next appearance (UserJot: [LRE plan: show what it would take when my target is out of reach](https://tacticusplanner.userjot.com/feedback/p/lre-plan-show-what-it-would-take-when-my-target-is-out-of), REQ-258, issue #931). Part 1 (why the list stops) shipped in `explain-plan-upgrades-shortfall`; this is part 2.

## What Changes

- The upgrade search gets a Plan anyway mode: no step is dropped for being ready too late, and every chosen step counts as done for every run, so the ceiling is the fully upgraded roster's. Ready dates still queue one after another. It stops at the target, at the 12-upgrade cap, or when nothing else adds points.
- Once the exploring search is over and even every recommendation leaves the chosen points target out of reach, the Upgrades step offers "Plan anyway" (opt-in, any step). On, it lists Plan anyway's recommendations for that target, grouped by the first run each is ready for and then "Ready after run N starts", says that points count every ticked upgrade as done, reads the verdict as "Once these upgrades are done: …", and says when the ticked upgrades are all ready and after how many farming days. "Show only upgrades ready in time" turns it off; choosing another target or run turns it off too.
- Teams, the token plan and Create keep counting each upgrade only from the run it's ready for; Create makes goals for the ticked upgrades as today.
- Copy in every locale.

## Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`: Plan anyway for a target out of reach.

## Impact

- `apps/web`: `pages/legendary-events` plan wizard (`plan-upgrades.ts`, `use-plan-draft.ts`, `upgrades-step.model.ts`, `upgrades-step.tsx`) and `legendaryEvents` copy. No API change.
