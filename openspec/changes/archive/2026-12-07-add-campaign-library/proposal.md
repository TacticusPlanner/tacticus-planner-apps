## Why

V1 had campaign pages where players could go battle by battle and see the enemies and their stats. V2 only shows a
battle's enemies when a raid suggestion opens it; there is no page to browse a campaign on its own. 15 players asked
for it in the December 2026 V2 survey ([REQ-271](https://tacticusplanner.userjot.com/feedback/p/browse-campaigns-and-their-battles-in-the-library),
tacticus-planner-apps#28).

## What Changes

- New public Library collection **Campaigns** at `/library/campaigns`: every standing campaign at each tier
  (Standard, Elite, Mirror, Mirror Elite) and every campaign event at each tier (Standard, Extremis), each a card
  that opens the campaign's page.
- A campaign's page (`/library/campaigns/{slug}`) shows the shared Library top bar (back, Previous / Next with
  "N of M"), the campaign's name, battle count and allowed factions, then its battles in play order: number, drop
  (with its chance), energy, unit slots, enemy power and the enemies' portraits.
- A battle opens the existing campaign battle dialog (enemies with their level and stats). The open battle is in
  the URL (`?battle={battleId}`), so a battle can be linked to.
- The NPC page's "Encountered in" rows for a Campaign or Campaign Event link to that campaign's Library page
  instead of the signed-in My Game pages.
- No API change: the page reads the existing `campaign-definitions`, `campaign-battles` and `npcs` datasets.

## Capabilities

### New Capabilities

- `campaign-library`: the Library's Campaigns list, campaign page and battle dialog link.

### Modified Capabilities

- `library-entity-routes`: Campaigns joins the canonical collections.
- `npc-library`: Campaign and Campaign Event encounter rows link to the campaign's Library page.

## Impact

- `apps/web/src/fsd/pages/library` (new `campaigns` model and UI, route, NPC encounter links)
- `apps/web/src/fsd/widgets/battle-preview` (exports the dialog itself, which now loads its own copy)
- `apps/web/src/fsd/app/layout/nav-items.ts` (Library › Campaigns)
- `apps/web/public/locales/en/library.json`
