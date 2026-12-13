## Why

V1's Library had an Upgrades page: every material with its recipe, where it drops and the characters that use it, open to anyone. V2 only lists materials on My game › Inventory, which needs a synced inventory. 27% of the December 2026 survey picked a Library Upgrades page as a top-3 feature to add next (REQ-164, apps#875). Follows `restore-upgrade-users`, which added "Used by" to the Inventory material details.

## What Changes

- New Library › Upgrades page (`/library/upgrades`): every upgrade material as a tile, with search, Filters (Rarity, Stat, Kind) and Group by (None, Rarity, Stat), state in the URL.
- A tile opens the material's details (`?material=`): recipe tree without holdings, where to farm a basic material, and "Used by" (Still needed with a synced roster, every character otherwise).
- The recipe, farm spots and Used by pieces move into one widget shared with the Inventory details.
- Navigation search opens a material's Library details when the player has no inventory, and keeps opening Inventory › Upgrades when they do.

## Capabilities

### New Capabilities

- `library-upgrades`

## Impact

- `apps/web`: `pages/library` (route, list page, details dialog, tour), `widgets/upgrade-material` (renamed from `upgrade-users`, plus recipe and farm spots from the Inventory dialog), Library nav entry, navigation search, `library` copy in every locale. No API change.
