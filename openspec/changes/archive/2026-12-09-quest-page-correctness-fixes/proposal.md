## Why

Correctness review of apps#1037: the read-only "last quest" could open an older quest and contradict the picker's "Next" mark, Previous / Next kept the old battle's scroll position, score events fired on every keystroke, a compact objective chip could be a bare number, and new logic sat in `ui/`.

## What Changes

- Last quest: the run that ended last in the whole calendar (`lastQuestHero`), served by `useQuestInstance` as `lastHeroId`; the schedule marks "next" only within the 120-day look-ahead.
- The battle sheet body and the desktop detail column remount per battle, so a battle opens at its top.
- `quest_score_entered` is sent once per quest, battle and field (`createScoreEventGate`).
- Compact objective chips show the objective's words when it has no icon.
- A full bank entered just now counts as full now.
- Logic moved to `features/quest-event/model` with tests: `splitEnemies`, `dropOdds`, `tierToImprove`, `estimateVerdict`, `questPickerHeroes`, `questRunStatus`.

## Impact

- Specs: quest-event-tracker, quest-event-battle-detail.
- Code: apps/web quest-event feature and dailies quest page.
