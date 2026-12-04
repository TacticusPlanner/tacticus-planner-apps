## Why

UserJot [Incorrect Onslaught Goal Calculation](https://tacticusplanner.userjot.com/feedback/p/incorrect-onslaught-goal-calculation) (REQ-263, issue #946): an Epic 3★ Tyrith with an Ascension goal to Legendary blue 1 and Onslaught selected shows 77 tokens. The player already owns the shards to promote to Legendary, so every shard still to farm is earned while Tyrith is Legendary, where Onslaught pays about 20 per run, not the Epic 10 to 11. Splitting the goal in two (Epic 3★ → Legendary 3★, then Legendary 3★ → Legendary blue 1) still shows 77 on the second goal.

The spec said the per-run yield comes from the character's _current_ progression. That rule was written so a target above Mythic doesn't switch the yield to Mythic shards, but it also pins a goal that crosses a rarity, or a chained goal that starts above the roster, to today's rarity. In game the reward follows the rarity the unit has on each run.

## What Changes

- `ascensionResourceNeed` also returns `shardsByRarity`: the remaining regular shards split by the rarity the unit has while farming them (a step's shards are farmed at the rarity of the progression it starts from), with owned shards paying for the earliest steps first. A goal's steps already start from the later of its saved start and the roster's progression.
- New shared `regularOnslaughtYield` (`entities/goal-farming/lib/onslaught-yield.ts`): tokens = Σ per rarity ⌈shards ÷ that rarity's per-run yield⌉; the day-loop supplier uses the effective average (total shards ÷ total runs). Without a split it uses the goal's effective start rarity (the later of its start and the roster).
- `computeGoalAcquisition` (Goals table, Insights, Today/Raids Plan, LE plan) uses it, so the token count and "Done by" match the rarities the goal farms in.
- The create preview and the Edit goal dialog show the same effective per-run yield in their "≈ X shards/day" note, from the goal's effective start and its split.
- The Mythic rule stays: regular-shard steps never use the Mythic row because the target crosses Mythic; Mythic-shard steps keep the Mythic row.
- Promotion is assumed as soon as a step's shards are in hand (orbs are not waited for), as decided on the issue.

## Capabilities

### Modified Capabilities

- `goal-acquisition-source-picker`: the Onslaught shards/day note (create and Edit goal) follows the rarities the goal farms in.
- `goal-farming-estimates`: the Onslaught supply and tokens are priced per farming rarity.

## Impact

`apps/web`: `entities/goal-farming` (`progression-cost-calc.ts`, `goal-acquisition.ts`, new `onslaught-yield.ts`), `features/goal-planning` (`goal-creation-form/onslaught-yield.ts`, `use-progression-preview.ts`, `goal-edit/use-goal-edit-acquisition.ts`, `ui/goal-edit/goal-edit-form.tsx`), and colocated tests. No API, copy or i18n change.
