## Why

On a character's Rank-up materials tab, Owned stayed at 0 with "Include my upgrades" on for a character the player hasn't unlocked, and the switch left Apply disabled, as if the change wasn't accepted ([Owned Materials and Apply Button Bugs](https://tacticusplanner.userjot.com/feedback/p/owned-materials-and-apply-button-bugs), issue #1221).

## What Changes

- "Include my upgrades" counts the synced inventory for every character, unlocked or not.
- The switch sits below Apply and Share, apart from the options Apply commits. It still takes effect at once.
- Owned and Missing show only while the switch is on.
- Signed in with nothing synced yet, the switch is disabled with the existing sign-in and sync note.
- The "Crafted upgrades needed" energy hint says when the total counts every copy and when only the missing ones.

## Capabilities

### New Capabilities

### Modified Capabilities

- `character-unit-details`: how "Include my upgrades" works, and when Owned and Missing show.

## Impact

- `apps/web/src/fsd/pages/library` (Rank-up materials tab, desktop and mobile). No API change.
