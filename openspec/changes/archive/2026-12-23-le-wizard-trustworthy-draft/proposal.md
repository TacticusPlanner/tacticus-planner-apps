## Why

The wizard can plan from an empty roster when it opens during the first sync, loses team edits on a reload, and some of its lines are wrong or repeat themselves. Half of the plans created have no goals, and a failed Create leaves no trace of what failed.

## What Changes

- Wait for the first roster sync before planning, with a loading state.
- Show when the roster was synced, with Sync; after a new sync, offer Update plan (REQ-344).
- Count goals, not units, on Create and in its message.
- Say "Extra cushion" for upgrades selected on a target already reached.
- Keep the whole draft, team edits and step included, across a reload or leaving. The leave prompt goes away.
- Show finished runs as one "So far" row in the forecast.
- Correct the Assumptions text.
- Send the chosen target's verdict once the search is over.
- Create no empty project; add goals that already exist to the project instead.
- Record which part of Create failed and why.
- Clearer wording, a progress bar that keeps its space, shared icon buttons, empty and error states, only editable runs in Assumptions, current and final rank in Review.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`
- `legendary-event-plan-generation`

## Impact

- `apps/web/src/fsd/pages/legendary-events`: `model/plan-wizard/` and `ui/plan-wizard/`.
- Locales en/de/es/fr. No API change.
