## Why

Edit goal's days line knows campaign nodes only. A goal that needs a Mythic material sold in shops reads "No accessible farming location provides a required resource", right above the shop offers ticked for that material, while the plan does count them. Since Edit goal shares the stock in priority order (`share-stock-in-edit-goal`), lower-priority goals run into this more often.

## What Changes

- **Edit goal's days count the ticked Mythic-material shop offers**, with the plan's own supply rule. Unticking the last offer of a material brings the message back.
- **No days show while the shop offers are unknown**, instead of a wrong message.
- The note under a Rank goal's days also names shop offers, because other goals may use the same ones.

## Capabilities

### New Capabilities

### Modified Capabilities

- `goal-edit-dialog`: the days of the estimate count the selected shop offers.

## Impact

- `apps/web/src/fsd/features/goal-planning`: `useMythicMaterialSelection`, `useGoalEditEstimate`. One text in four languages. No API change.
