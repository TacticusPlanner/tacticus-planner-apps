## Why

Some icons were the planner's own copies of game art: the seven campaign events' Extremis icons, the Onslaught glyph, the crafted-material badge, the generic forge badge and an orphan `LionHelm` ability icon. The Extremis files came from V1 in mixed sizes (three are 120x95), so those icons looked blurry or the wrong size next to the game's own. The game ships the parts these icons are drawn from, so the copies can go.

## What Changes

- An event's Extremis icon is stacked from game sprites: the Extremis card's winged ring (`ui/ui_campaignevent_card_faction_portrait_underlay`) with the event's faction emblem in its centre, the same emblem its Standard tier shows. `campaignIcon` now returns a layered icon for it, and the places that show campaign icons take either kind.
- The Onslaught token next to goals, Plan runs and NPC encounters is the game's Onslaught Battle Token (`atlases/ui_icon_resource_token_battle_waves`), the art the home screen's token already uses.
- The crafted-material badge is stacked from the game's corner plate (`atlases/ui_underlay_upgrades_corner`) and hammer (`atlases/ui_icon_hammer`).
- A shop's forge badge with no rarity uses the game's `atlases/ui_icon_ForgeBadge`.
- `abilityIcon("LionHelm")` no longer has a special case: no unit, NPC or item uses that ability, and Azrael's relic (`LionHelmRelic`) already shows the game's icon.
- A layered icon's sprite can keep its own shape inside its box (`fit: "contain"`), for emblems that are not square.
- The replaced files under `public/game_catalog/curated/` (`campaigns/`, `upgrade-crafted-badge.webp`, `misc/forge_badges_generic.webp`, `abilities/`) are deleted.

## Capabilities

### Modified Capabilities

- `datamine-source`: the requirement that stacked icons are layers of game sprites gains scenarios for the Extremis campaign icon and the crafted badge.

## Impact

- `packages/game-catalog` icon helpers (`campaign`, `resource`, `upgrade`, `ability`, `layered`).
- `apps/web`: campaign icon fields typed as `GameIcon`, `EntityIcon` layer fit, `UpgradeIcon`, the Library campaign icon box, `datamine/sprites.txt` (+4 sprites).
