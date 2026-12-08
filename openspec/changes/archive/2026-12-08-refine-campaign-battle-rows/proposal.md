## Why

Feedback on the Library's campaign pages (apps#1020): every battle of a campaign repeats the same energy cost; the unit slots, enemy power and drop chance are spelled out in words that crowd the row and don't line up from row to row; a single enemy hides its count; two board objects show initials instead of their art; the battle number doesn't look like the game's map node; and the battle dialog can't step to the next battle.

Companion change: `campaign-battle-boss` in `tacticus-planner-api` serves `boss` on campaign battles. This half reads it when present.

## What Changes

- The campaign header shows the energy its battles cost ("6 energy per battle"); a row shows energy only when its battle costs something else (Indomitus's tutorial battles).
- Each row: the battle number in the game's node frame (round; round with laurels and the boss's portrait for a boss battle; the spiky elite ring on Elite, Mirror Elite and Extremis; the ring with wings for an elite boss; the ring tinted red for a challenge battle), the drop with a dice icon and its rate, then the enemies (with "×1" too), the enemy power (fist icon) and the unit slots (the game's deploy chevron) in fixed columns at the end. Their names are tooltips and screen-reader text.
- The battle dialog, opened from a campaign page, has Previous / Next buttons and "N of M"; its unit slots use the deploy chevron.
- Imperial Crate, Oil Drum and Explosive Oil Drum (and the other plain `Debris_` objects) show their game art.

## Capabilities

### Modified Capabilities

- `campaign-library`: battle rows and the battle dialog as above.

## Impact

- `packages/game-catalog`: `boss` on the campaign battle schema (optional), `deploySlotsIcon`, `battleNodeSprites`, `Debris_*` portraits; five datamine sprites added to `sprites.txt`.
- `apps/web`: Library campaign page, row and node; `CampaignBattleDialog` gains an optional `navigation`.
