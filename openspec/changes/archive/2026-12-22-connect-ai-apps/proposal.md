## Why

Players want their AI app to read their planner data (REQ-346, #1178). The API can now connect Claude (`connect-ai-apps` in tacticus-planner-api), but only after the player says yes, and the player can say so only where they are signed in: here.

## What Changes

- A page at `/connect` that names the app asking for access, what it may read and where it runs, with Connect and Cancel.
- A "Connected apps" dialog in the account menu: how to connect an app, the connected ones, and Disconnect.
- Both are hidden behind the `ConnectedApps` feature flag.

## Capabilities

### New Capabilities

- `connected-apps`: approving an AI app, and seeing and disconnecting the connected ones.

### Modified Capabilities

None.

## Impact

- `pages/connect-app`, `widgets/connected-apps`, queries in `entities/account`, one route, one account menu entry, texts in four languages.
- Companion change: `connect-ai-apps` in tacticus-planner-api, which deploys first.
- Builds on `add-sign-in-sessions` (#1180).
