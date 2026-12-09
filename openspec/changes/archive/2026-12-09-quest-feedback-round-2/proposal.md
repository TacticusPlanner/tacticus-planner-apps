## Why

Severyn's second phone feedback round on Dailies > Quests (Dec 9, after #1040): the header repeats itself and spells out what icons say, the "What can I clear?" card promises points that depend on how well the player plays, goal drops list unit names, orbs miss their alliance emblem, the rewards strip lists every rarity apart, the battle rows and the battle sheet carry more than fits a phone, the eligible units show power instead of what a player compares, and Parasite battle 6 shows 5 deploy slots on a board with 4.

## What Changes

- Header: no big portrait (the picker's portrait is larger), the featured hero's shard icon in place of the word, the compact progression for star steps, only the countdown (the picker shows the dates), and "Quest Bundle" scrolls to a new bundle offer card at the end of the page (price, what it pays on purchase, shards per medal). The catalog serves the bundle (api: `quest-events` `bundle`).
- "What can I clear?": no "only just" count; points and crates as an at-least / at-most range (at least = 3 medals, no Lightning Victory, only the objectives the team surely meets); tier chips scroll to that tier's battles.
- Goal drops (list and battle sheet): an "N goals" chip opens the goals (unit, target) in a popover instead of unit names.
- Orbs everywhere draw the alliance emblem on the rarity orb (`allianceOrbIcon`): quest crates, Goals chips and Insights, Library mythic quests.
- Rewards still to earn use the Goals page chip grouping, moved to `shared/ui` (`ResourceChipList`, `foldResourceChips`); Goals keeps its behaviour (Machine of War pools included).
- Battle rows drop the enemies and fit one line on a phone (objective chips icon-only).
- Battle sheet: one facts row (tier cap, most points, an "i" popover with every rule), the deploy slots, Lightning Victory turns and enemy power right above the board, the board centred and up to 28rem wide; suggested team rows show rarity, stars and rank at the cap. The drop's jar hint names the battle's odds.
- Eligible units dialog: rarity, stars and rank at the cap instead of power (the footer keeps the team power); allowed-faction units that break an objective follow below a divider.
- Deploy slots come from each battle's datamine `spawnpoints` (api), so Parasite battle 6 reads 4.

## Capabilities

### Modified Capabilities

- `quest-event-battle-detail`, `quest-event-readiness`, `quest-event-tracker`, `quest-event-teams`, `quest-event-rewards`

## Impact

apps/web quest feature and page, `shared/ui` resource chips, Goals chips and Insights, Library mythic quests card, `game-catalog` (shard and quest token icons, quest `bundle` schema), OpenAPI pin to api#330.
