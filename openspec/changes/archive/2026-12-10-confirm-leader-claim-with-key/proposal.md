## Why

A Co-Leader whose claim is pending can only be confirmed by a confirmed leader. When that leader is inactive, the Co-Leader is stuck (Discord report on UserJot REQ-292, follow-up to #1033): replacing the key is refused until they are confirmed. The API now lets a pending Leader or Co-Leader confirm themselves with a working Guild API key without storing it (`POST guild/claim/confirm-with-key`, api `confirm-leader-claim-with-key`).

## What Changes

- Guild › Settings › General shows a waiting Leader or Co-Leader a "Confirm yourself with a Guild API key" card, first, with the key steps. Success updates the guild, so the card goes and the caller sees what a confirmed leader sees. A rejected claim gets its own message.
- The waiting notice on `/guild` tells a pending Leader or Co-Leader that a working key confirms them, with a link to Settings › General, also when the guild has confirmed leaders.

## Capabilities

### Modified Capabilities

- `guild-member-management`: "Waiting callers learn who confirms them" leaves keys for leaders to the new "Waiting leaders are offered a key confirmation"; adds "Waiting leaders confirm themselves with a key" and "A refused key confirmation says why".

## Impact

New API call `confirmGuildClaimWithKey`; API pin moves to the api change. Copy in en, de, es, fr. No new routes.
