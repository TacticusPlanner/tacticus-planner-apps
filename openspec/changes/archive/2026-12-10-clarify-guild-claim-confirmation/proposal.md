## Why

A pending Leader or Co-Leader reads "A leader hasn't confirmed your Planner account yet. Storing a working Guild API key confirms you only while the guild has no confirmed leader." and, when they try the key, "A confirmed Leader or Co-Leader must confirm you in Planner first." Neither says who that leader is or where they confirm others, so it reads as a dead end (UserJot REQ-292, apps#1033). Confirmed leaders also miss the waiting claims, which only show as a line on the Guild page.

## What Changes

- The pending and rejected notices name the confirmed leaders ("Ask Bob or Alice to confirm you in Guild › Settings › General › Players"), from the API's new `confirmedLeaderMemberIds`. Without a confirmed leader, a pending leader is told that storing a working key confirms them, with a link to Settings, and a pending member how the first leader gets confirmed.
- A refused key replacement names the confirmed leaders too; every refusal for an unconfirmed caller says where confirming happens.
- The Settings › General tab shows the number of waiting claims to a confirmed leader.

## Capabilities

### Modified Capabilities

- `guild-member-management`: "Callers see their own claim" (count on the General tab); new "Waiting callers learn who confirms them".
- `guild-access-onboarding`: "A refused key replacement names the confirmation it needs".

## Impact

Needs the API's `confirmedLeaderMemberIds` (companion api change `clarify-guild-claim-confirmation`). Copy in all four locales; `guild.claim.pendingLeader` is replaced.
