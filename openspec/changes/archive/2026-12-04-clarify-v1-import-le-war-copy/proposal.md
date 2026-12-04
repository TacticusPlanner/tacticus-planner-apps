## Why

The V1 import's Legendary Event part says "Event progress is not imported", and players read that as "my Legendary Event progress is lost". It isn't: the part already brings teams, notes, run inputs and Maybe clear / Stop here marks, and cleared battles come from the Tacticus API sync, which is the only source of cleared progress in V2. The part is also labelled "Legendary Event teams", which undersells it. The Teams part says "V1's War Defense and War Offense plans are not imported", although War Offense and War Defense teams do come over with their modes; only V1's deployed-units list and War Defense slot picks stay behind.

## What Changes

- Rename the `legendaryEventPlans` part (and its result section) from "Legendary Event teams" to "Legendary Event plans".
- Its description says cleared battles aren't copied from V1 because they come from the Tacticus API sync.
- The Teams part's description says teams keep their War Offense and War Defense modes, and that only V1's deployed-units list and War Defense slot picks are not imported.
- The spec's Teams limit is corrected from 20 to 50 (the copy and the API already say 50).

## Capabilities

### Modified Capabilities

- `v1-profile-import`: the Legendary Event part's name and description, and the Teams part's description.

## Impact

- `apps/web`: three `goals.v1Import` strings and the result title in every locale, and the copy tests. No API change.
