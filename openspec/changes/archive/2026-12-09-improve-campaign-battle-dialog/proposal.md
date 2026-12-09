## Why

Second round of feedback on the Library's campaign pages: on a phone the battle dialog is a short sheet with the map behind a "Map" button and Previous / Next at the top; the dialog doesn't say what a battle rewards or how good its drop is per energy; its energy, unit slots and enemy power have no explanation a touch user can open; the Library top bar wraps to a second row on a phone once the position is "14 of 30"; and a campaign event's battles don't show where the rarity cap changes.

Companion change: `campaign-battle-rarity-cap` in `tacticus-planner-api` serves `rarityCap` on campaign event battles. This half reads it when present.

## What Changes

- On a phone the battle dialog is full screen, always shows the map, and has Previous battle / Next battle in its footer.
- The dialog lists the battle's rewards: every-win rewards with their drop rate and the item pieces per energy spent, and one-time rewards (first wins by medals, milestones).
- Energy, unit slots and enemy power in the dialog are hints that open on tap as well as on hover.
- The shared Library top bar stays on one row on a phone (the back label truncates, the position never wraps).
- A campaign event's battles are grouped under "Units up to {rarity}" headings (Common to Rare on Standard, Epic to Mythic on Extremis).

## Capabilities

### Modified Capabilities

- `campaign-library`: rarity-cap sections, the one-row top bar, and the battle dialog as above.

## Impact

- `packages/game-catalog`: optional `rarityCap` on the campaign battle schema.
- `apps/web`: `CampaignBattleDialog` (full-screen phone layout, rewards section, hint summary, optional `useRewardFormat`), Library campaign page sections, `UnitNavBar`, locales.
