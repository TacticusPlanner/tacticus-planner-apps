## Why

Tacticus does not share quest progress with the planner, so few players enter their scores by hand (Severyn, Dec 9 2026: manual input comes second). The Quest tab should be useful with no input and when no quest is live: what the synced roster clears, what to prepare, what the quest pays the featured hero, and which quests come next.

## What Changes

- "What can I clear?" card at the top: battles the roster clears per tier, with the points, crates and shards that adds up to, from the clear estimates alone.
- Rank-up prep list: the single rank-ups (no ascension) that make the roster clear more battles, with farming days and the ready date from the Legendary Event wizard's estimator, checked against the quest's start, and Add goal / Open goal.
- The Legendary Event wizard's farming-days estimator moves from the LE page to a shared `upgrade-farming` feature so both pages use it. The quest plan engine becomes a pure planner that can re-plan a battle with one unit ranked up.
- Header payoff row: "This quest: up to 17 shards → … · 119 with the Quest Bundle → …", with a hint that breaks it down.
- Goal drops move above the battle list.
- Upcoming quests strip (running and next runs, with dates and Live / Next); tapping opens that quest. Home rows for an upcoming quest and the calendar's "Open planner" open the quest on its own hero (`?hero=`).
- All manual tracking moves into a section at the end: a dismissable "not synced" notice while the quest runs, the score summary, attempts, the Quest Bundle toggle and a compact score table for all 17 battles. The battle detail no longer has score inputs.
- `quest_goal_opened` gains `source` (rewards or prep) and `unit_id`; `quest_battle_opened` sources gain `prep` and `scores`.

## Capabilities

### New Capabilities

- `quest-event-readiness`: the "What can I clear?" card.
- `quest-event-prep`: the rank-up prep list.

### Modified Capabilities

- `quest-event-tracker`: page order, header payoff row, upcoming strip, score inputs in the tracking section, summary placement, tour.
- `quest-event-rewards`: the Quest Bundle toggle sits in the tracking section.
- `home-events-widget`: an upcoming quest row opens that quest.
- `home-events-calendar`: a quest's planner link opens that quest.

## Impact

apps/web only: `features/quest-event`, new `features/upgrade-farming` (moved from `pages/legendary-events/model/plan-wizard`), `pages/dailies` (Quest page, prep hook, tour), `pages/home` links, analytics event types, `quest` and `dailies` locales (en, de, es, fr).
