## Why

While one Legendary Event is live, the Tacticus API can send that event's progress for the player's other events. The planner then shows wrong points and targets for them (a player saw 21k for Farsight's blue star instead of about 19k during Lysander's event). The bug is on the game's side, and players can't tell their figures are affected.

## What Changes

- An info note on the event page (every tab) and in the plan wizard, naming the live event and saying the figures may be wrong until it ends and the player syncs again.
- It shows only for an unfinished event with synced progress, while another event is live or when the last sync was made while another event was live. It can't be dismissed; the first sync after the live run ends clears it.

## Capabilities

### Modified Capabilities

- `legendary-events-hub`: the event page and the plan wizard warn that synced figures may belong to another live event.

## Impact

- `apps/web`: the Legendary Events page slice and one `legendaryEvents` locale key in every locale. No API change, and no synced figure is corrected.
