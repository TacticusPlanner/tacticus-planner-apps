## Why

The API change `guild-raid-members` keeps each Guild Raid season's last hits and makes guild leaders confirm who each member is. Leaders need a screen to do that, and waiting members need to know why.

## What Changes

- Guild Settings gains a "Players" card for verified leaders: name players, confirm, reject, and confirm all.
- The Guild page tells a caller whose claim is pending or rejected what to do, and tells leaders how many claims wait.
- Key replacement and guild deletion explain the verification requirement when refused.
- The Members tab shows the names leaders assigned instead of masked ids, to every guildmate.
- The privacy page covers names and claims.
- The committed API contract and generated types are refreshed from the API change.

Not included: access levels, readiness opt-out, showing raid hits, loading older seasons, and the V1 name import.

## Capabilities

### New Capabilities

- `guild-member-management`: the Players card and the claim notices.

### Modified Capabilities

- `guild-access-onboarding`: refusals of delete and key replacement that need verification.
- `privacy-policy`: what the notice says about guild names and claims.

## Impact

- `entities/guild`, `features/guild-access`, `pages/guild`, `pages/privacy`, locales in en, de, es and fr, the guild tour, and the committed API contract.
- Companion: `tacticus-planner-api` change `guild-raid-members`, which applies and merges first.
