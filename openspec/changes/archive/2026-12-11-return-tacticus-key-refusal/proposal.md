## Why

When Tacticus refuses the player's saved API key (revoked or replaced in the game, or missing the Player scope), a player-data sync failed with a raw "PlayerData sync request failed with status 400." in the Sync control's tooltip, which doesn't tell the player what to fix. The API (companion change `return-tacticus-key-refusal` in `tacticus-planner-api`, issue #337) now answers 422 with `issueCode` `tacticusApiKeyForbidden`.

## What Changes

- `PlayerDataHttpClient.triggerSync` throws `PlayerDataKeyRejectedError` for a 422 `tacticusApiKeyForbidden`.
- The player-data provider exposes `keyRejected`; the Sync controls show a translated "Tacticus refused your API key…" message instead of the raw error.
- No API type re-pin: the issue code is read from the problem body, so this works before and after the API deploys.

## Capabilities

### New Capabilities

- `player-data-sync-status`: a refused key has its own message.

## Impact

`packages/player-data` (`player-data-api.ts`, `player-data-errors.ts`), `app/providers/player-data-provider.tsx`, `shared/player-data-status`, `features/player-data-sync/model/use-player-data-sync-status.ts`, `common.json` in en/de/fr/es.
