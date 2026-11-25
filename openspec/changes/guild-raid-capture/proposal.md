## Why

The API change `guild-raid-capture` adds `GET /api/v1/guild/raid/seasons` while storing past Guild Raid seasons. The web client's committed API contract must follow, so later guild raid pages can be built on its types.

## What Changes

- Refresh the committed OpenAPI document and generated types from the API change.
- No page, query, text or navigation changes. Nothing calls the new endpoint yet.

## Capabilities

### New Capabilities

None. No user-facing behavior changes, so this change sets `skip_specs`.

### Modified Capabilities

None.

## Impact

- `apps/web/openapi/api.json`, `apps/web/openapi/api.ref` and `apps/web/src/fsd/shared/api/schema.d.ts`.
- Companion: `tacticus-planner-api` change `guild-raid-capture`, which applies and merges first.
