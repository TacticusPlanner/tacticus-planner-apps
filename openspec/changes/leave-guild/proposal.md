## Why

A player who left their guild in Tacticus stays attached to it in Planner. When the old guild's Guild API key no longer works it can't sync, and Delete guild refuses without a fresh check of that key, so the player keeps seeing the old roster and never reaches the registration form (UserJot REQ-260, issue #935). Our reply to the reporter promised a "leave guild" option.

## What Changes

- A "Leave guild" action on the Guild page for every role: an outline button for members and Officers, and an item in a "More guild actions" menu next to Sync for a Leader or Co-Leader, with Delete guild moved into the same menu. It asks for confirmation, calls `DELETE guild/membership`, and refreshes the guild state, which lands on the registration form.
- When Sync fails because Tacticus rejected the stored key (400) or no longer lists the caller as a leader (403), the page adds "Not in this guild any more? Leave it in Planner." with a link that opens the confirm.
- The Delete guild dialog points to Leave guild after the same two refusals.

## Capabilities

### Modified Capabilities

- `guild-access-onboarding`: adds leaving a guild and the pointers to it.

## Impact

- Generated API types pinned to the API branch of the companion change; re-pinned to its merge SHA before merge.
- Strings in en, de, es and fr.
- **Companion**: `tacticus-planner-api` change `leave-guild` (`DELETE guild/membership`), applied first.
