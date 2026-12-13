## Why

V1's Library Upgrades page listed the characters whose rank-ups use each material. Players used it to decide whether a material offered in a shop is worth buying or stockpiling, even when it isn't in their goals. V2 has no such list (REQ-164, apps#875; 27% of the December 2026 survey picked it as a top-3 feature to add next). Players also asked to see only the characters they own that haven't passed that rank yet.

## What Changes

- My game › Inventory › Upgrades material details get a "Used by" section: the characters whose rank-ups use the material, directly or inside a crafted upgrade: a row per character with the ranks that use it and how many they take, soonest need first. Each row opens the character's Library page.
- With a synced roster the section opens on "Still needed": owned characters below that rank, or at it with those slots not filled, counting only what is left. "All characters" lists every character, unowned ones muted.
- The section is a shared widget, so the planned Library › Upgrades page reuses it.

## Capabilities

### New Capabilities

- `upgrade-material-users`

## Impact

- `apps/web`: `entities/rank-lookup` (`upgradeUsers`, `remainingUpgradeUse`), new `widgets/upgrade-users`, Inventory material details dialog, `inventory` copy (`upgrades.usedBy.*`) in every locale. No API change: the `characters` catalog's `rankUpUpgrades` and the roster's `rank` / `appliedUpgradeSlots` already carry everything.
