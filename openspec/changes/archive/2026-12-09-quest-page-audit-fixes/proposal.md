## Why

The Quest page style and UX audit (Dec 9 2026) found that on a phone the first battle sat 1,240 px down, on desktop picking a low battle changed a detail panel off screen, the phone battle sheet read in the wrong order with no way to step between battles, and the clear estimate showed margins like 3,961% because items above a tier's rarity were counted at their own rarity. Severyn marked 24 of its 25 rows to fix before the Dec 16 quest (T1, remembering team picks, is not done).

## What Changes

- Both layouts read summary, battles, goal drops, attempts, rewards. The summary holds the next crate's rewards and, on a phone, the attempts line (audit L1, R2).
- Desktop: the selected battle's detail sits in a sticky right column that scrolls on its own (L2). Phone: a battle opens full screen, titled "Battle 4 · Uncommon" with its node frame, with Previous / Next in the footer (D1).
- The detail reads title, lineup facts, score inputs, team and estimate, objectives, board (always shown, full width), enemies, drop (D1, D4, S2). The cap line is labelled ("Uncommon 4★ · Bronze I · abilities 17 · items 5", D3); enemy power is computed from the enemies when the data has none (D2); the drop shows the dice with "75% per win" (D5).
- Battle rows follow the Library campaign rows: node frame, drop with dice rate, enemies ×N, deploy slots in a fixed end column, objective chips as icons with tap hints; tier headings say "N to improve" or "All perfect" (B1–B3).
- Items above a tier's rarity count as the same item (same series) at the cap rarity and its highest level, per Severyn; relics and series without that rarity are left out (E1). A margin of 100% or more reads "Clears easily".
- While battles are open, the projection takes the better of an entered score and the estimate, "if you replay" (S1).
- Attempts: the entry shows its maximum, a full bank says tokens aren't regenerating, the assumption text says how to remove it (S3). A preview hides the score inputs and says when scores open, with no points-left list (S4). The best-attempt label is read once (S5).
- Rewards: each reward icon is a hint (tap on touch) naming the reward and amount; the next crate shows only the points to go (R1, R3).
- Picker: calendar order with dates and Live / Next marks, the browsed hero in the URL (`?hero=`). With no quest running or announced, the last quest opens read-only with "Next quest not announced yet" (N1, N2).
- Header: the lineup rule moves into an info hint; the team's featured mark is a pin icon; the page description is one line (N3, N4).
- PostHog: `quest_battle_opened`, `quest_score_entered`, `quest_tokens_set`, `quest_hero_browsed`, `quest_team_options_opened`, `quest_goal_opened`, `quest_bundle_toggled` (X1).

## Capabilities

### Modified Capabilities

- `quest-event-tracker`: empty state, picker, header, battle rows, preview inputs, summary, layouts, tour.
- `quest-event-battle-detail`: header, board, drop.
- `quest-event-teams`: item capping, team placement.
- `quest-event-clear-estimates`: "clears easily", projection with replays.
- `quest-event-token-plan`: entry maximum, assumption label, full-bank warning, placement.
- `quest-event-rewards`: crate track rows, reward hints, placement.

## Impact

`apps/web` only: `features/quest-event`, `pages/dailies/ui/quest*`, the shared `BattleNode` and `IconStat` (moved from and shared with the Library campaign rows), `shared/analytics`, incursion planning (same item capping), and the `quest` and `dailies` locales in en, de, es and fr.
