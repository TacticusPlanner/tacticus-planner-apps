# Tasks

## 1. Need split

- [x] 1.1 `ascensionResourceNeed` returns `shardsByRarity` (owned shards pay the earliest steps; each step's shards keyed by the rarity of the progression it starts from) (`progression-cost-calc.test.ts`).

## 2. Yield

- [x] 2.1 Add `regularOnslaughtYield`, `regularOnslaughtRewardKey` and `effectiveStartProgression` in `entities/goal-farming/lib/onslaught-yield.ts` (`onslaught-yield.test.ts`).
- [x] 2.2 `computeGoalAcquisition` prices regular-shard tokens and the Onslaught supplier per farming rarity, falling back to the goal's effective start rarity (`goal-acquisition.test.ts`: crossing, mixed, chained, stale start).
- [x] 2.3 The create preview and the Edit goal dialog pass the goal's effective start and split to `onslaughtShardsPerRun` (`goal-creation-form/onslaught-yield.test.ts`).

## 3. Gates

- [x] 3.1 Changed tests with vitest, `pnpm typecheck`, eslint and prettier on changed files.
