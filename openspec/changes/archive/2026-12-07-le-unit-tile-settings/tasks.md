## 1. Tile view

- [x] 1.1 Tile view context in `entities/legendary-event` (parts, defaults, portrait-or-name rule) replacing the Rank shading context.
- [x] 1.2 Chip hides each part the view hides, shows the equipped relic, and moves the rarity badge into the portrait's place without one.
- [x] 1.3 Map the view to the account's `LegendaryEventTileHide*` preferences; provide it once in the Legendary Events layout with the relic lookup.

## 2. Settings and places

- [x] 2.1 Unit tiles section with a preview in the Legendary Event settings dialog; drop the Event board's Rank shading switch.
- [x] 2.2 Use the chip in the plan wizard's Teams step and the team suggestions dialog.
- [x] 2.3 V1 import copy mentions the unit tile view; translations in de, es and fr.

## 3. Checks

- [x] 3.1 Tests for the mapping, the chip, the board and the settings dialog; typecheck, lint, knip, steiger.
