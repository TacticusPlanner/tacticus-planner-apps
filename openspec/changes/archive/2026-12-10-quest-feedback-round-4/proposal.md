## Why

Severyn's Quest page feedback round 4 (Dec 10, 2026): the options dialog lacks the battle's objectives and the roles that matter in quests (healers, mechanics, summoners); the suggested team ignores those roles; the bundle's shard sources list counts but not what matching the bundle costs from each source (a Rogue Trader offer with a tiny chance looks as good as a node).

## What Changes

- The options dialog shows the battle's objective chips above the list; team members and options show Healer, Mechanic and summon icons.
- The suggested team prefers a healer, mechanic or summoner (summoners only on a no-healing or no-damage-taken battle; summoners don't count under "use no summons"). Like the LE team suggestions' support swap, the role only breaks ties: the team with it stays only when its clear verdict is as good as the strongest team's.
- "Where to get them" shows, per source, the days and energy or currency to get the bundle's shards from that source alone.
- Goal drops: the goals chip sits in the battle chips row, with the Goals icon.

## Capabilities

### Modified Capabilities

- `quest-event-teams`: role preference, role icons, objectives in the options dialog.
- `quest-event-rewards`: days and cost per shard source.

## Impact

apps/web `features/quest-event` (quest-team, quest-plan, quest-estimates, options dialog, team section, role icons), `pages/dailies` (quest page, goal drops, goals chip, shard sources), quest locales.
