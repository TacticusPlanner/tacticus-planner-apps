# Proposal

Fixes tacticus-planner-apps#1107 (UserJot REQ-308).

## Why

On the Lysander LRE the event currency (Oaths) shows the Astartes Requisition scroll icon, for example Run status "Milestone 31 · 227 points to go · +340 [scroll]". Requisition is a different resource. The game's Oath is a red wax seal.

## What Changes

- The Adeptus Astartes Legendary Event currency icon is the Oath seal, `liveevents/ui_icon_resource_event_currency_may_2026` (the May 2026 seasonal event paid in Oaths and uses this icon; it matches the wiki's Oath icon). The game ships no `Hre_Currency_AdeptusAstartes` glyph, which its `HRE/hreCurrency_AdeptusAstartes_*_WithIcon` text refers to.
- The requisition sprite is no longer used, so it leaves `datamine/sprites.txt` and `public/game_catalog/datamines/`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-events-hub`: "Run status is read from the synced progress chunk" names the Oath seal for Adeptus Astartes.

## Impact

- `packages/game-catalog`: `icons/event-resource.ts` (`legendaryEventCurrencyFiles`) and its test.
- Every surface using `legendaryEventCurrencyIcon` (Run status, Reward outlook, event page) shows the seal.
