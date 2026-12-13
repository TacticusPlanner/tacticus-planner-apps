## Why

Players plan for Adamantine III and Machine of War ability levels above 60 before the game releases them. One player (Szymon) AI-extrapolated A3 and pushed it into V1 through "Specific Upgrade Material" goals, which imported into V2 as noise. The game data already ships the A3 rank and XP slots but a "Coming soon" placeholder row of upgrades, and MoW ability costs stop at level 60. Severyn asked (Dec 13 2026) to plan both as regular goals, clearly marked as unconfirmed. The API (tacticus-planner-api PR 343) now serves a predicted A3 rank-up row (the character's own Adamantine I → II row, `predicted: true`) and predicted MoW cost rungs for levels 61-65 (`predicted: true`, gold +5k, badges and forge badges +1 per level, components 50; recipes repeat the last real one).

## What Changes

- **Rank ladder**: `Adamantine3` joins the rank ladder and the Mythic rank cap, so Rank and Upgrade goals, bulk goals, milestones and Library › Character lookup can target it. `highestReleasedRank` (Adamantine II) keeps the real roster cap for views that describe a player's actual roster (guild raid thresholds, Guild War enemy drafts, Collection tiers and quick filters, LE upgrade steps, quest tier caps).
- **MoW ability levels**: a Machine of War's ability goals, milestones, bulk goals and the Edit goal dialog reach level 65 (`maxAbilityLevelFor("Mow")`; a Mythic MoW's rarity cap is 65). Characters stay at 60. The Library MoW calculator follows the served ladder.
- **Unconfirmed chip**: a shared "Unconfirmed" chip (warning tint, explanation on hover) marks predicted data: on every labelled Adamantine III rank badge, beside Rank targets on the Goals board, on MoW ability targets above 60 (steppers, milestone options, the goal summary, the Goals board), and as a note in Library › Character lookup and the MoW calculator when the range reaches predicted data.
- Locale strings in en/fr/es/de; the `fonts/Rank_20` sprite.

## Capabilities

### New Capabilities

- `predicted-progression`: planning predicted A3 rank-ups and MoW ability levels 61-65, and how the UI marks them.

## Impact

- `packages/game-domain` (rank ladder, `highestReleasedRank`, `isPredictedRank`, `maxReleasedRankForProgression`, MoW ability caps, `isPredictedAbilityLevel`), `packages/game-catalog` (optional `predicted` on rank-up rows and MoW cost rungs), `apps/web` goal planning, Goals board, Library, roster views switched to the released cap, shared `UnconfirmedChip`, locales, datamine sprite list. Needs API PR 343.
