## Why

Review of the Campaigns Library (apps#1020) found an Elite drop shown as a bare chance, a battle row that grows tall
with many enemy types, a section heading that repeats the page title, a spinner where the page's shape is known, and
NPC encounter links that can bounce to the list.

## What Changes

- The first section is "Standing campaigns".
- Loading shows skeleton cards (or a header and rows) instead of a spinner.
- A drop the battle also guarantees reads as its amount plus the chance of one more ("1 Item (+33%)").
- Enemy power reads "1,234 enemy power", like the other stats.
- A battle row shows its first 3 enemy types, then "+N".
- NPC Campaign / Campaign Event rows link only to campaigns the Library can name.

## Impact

- Specs: `campaign-library`, `npc-library`.
- Code: `pages/library` campaigns model and UI, NPC encounters, `library` locales.
