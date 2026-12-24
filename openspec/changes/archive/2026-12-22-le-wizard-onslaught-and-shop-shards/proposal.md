## Why

The Legendary Event plan wizard leaves out units whose farming time "can't be estimated". Most of them are only short of character shards no reachable campaign node drops: the estimate farms regular shards from the campaign alone, although the game also gives them in Onslaught and the daily shops, and the goals page already counts both. On a test roster this left out 9 units for Lysander and 8 for Farsight. The wizard also counts Onslaught for Mythic shards but saves goals without that source, so the goals page reads those goals differently.

## What Changes

- An ascension in an upgrade chain counts Onslaught shards beside the campaign once the player has saved the alliance's Onslaught sector, for regular shards as well as Mythic ones.
- A unit with no reachable campaign node for its regular shards counts its regular-shard shop offers, for an unlock and for an ascension.
- Create saves those sources on the Unlock and Ascension goals, so the goals page and raids farm them the same way.
- The Onslaught note on the Upgrades step also appears when an ascension's regular shards have no reachable campaign node and the sector is not saved. Its wording now covers upgrades that are slower as well as ones left out.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-generation`: the shard sources a farming estimate counts.
- `legendary-event-plan-wizard`: the sources saved on created goals, and when the Onslaught note shows.

## Impact

- `apps/web/src/fsd/features/upgrade-farming`: `model/shard-sources.ts` (new), `model/farming-days.ts`.
- `apps/web/src/fsd/pages/legendary-events/model/plan-wizard`: `use-plan-draft.ts`, `plan-draft.ts`, `use-plan-create.ts`.
- Locales en/de/es/fr. No API change: the goals endpoint already accepts these sources.
- The Quest prep list shares the estimator but only ranks units up without ascending, so it is unchanged.
