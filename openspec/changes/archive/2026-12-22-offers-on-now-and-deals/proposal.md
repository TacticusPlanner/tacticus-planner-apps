## Why

A review of Library › Offers found that it lists every offer the game ever defined with no answer to "what is worth buying now": running events are mixed with ended ones, each size of a deal is its own row, an offer with no priced rewards reads "$0.00, 0.0×", and For you prices are off by default and look at shards only. Severyn chose which of the review's points to build before the release.

## What Changes

- Sections by time: On now (open, best offer first, with the free gifts of the day on top), Coming up, Not tied to an event, No date yet, Past events. More events are dated: seasons from the event shops, home screen events and Legendary Events from the calendar.
- One row per deal: its sizes (LD, MD, HD, SHD) are merged, with their prices, and the details have a Size select. The page says that the game picks which offers and sizes a player sees.
- A verdict per row (Great from 2×, Fair from 1×, Poor below), "Not valued" instead of 0.0×, and "at least" when a reward has no price.
- For you prices are on by default for a signed-in player and count everything the player's goals need (shards, upgrades, orbs, badges, XP), what no goal needs at a quarter of its list price, and a hero the player has at nothing.
- One Filters button instead of four selects, List / For you and Sort in the View slot, compact rows with reward icons, group icons, skeletons in the shape of the list, names for every reward.
- Links from an offer's details to its units and its event's planner page, and "See offers" links from unit, Hero Release Event, Quest and Legendary Event pages.
- Analytics: details opened, filter set, prices switched.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-offers`: sections by time, deals with sizes, verdicts, links.
- `offers-for-you`: on by default, every goal need, owned heroes.
- `product-analytics`: three declared events.

## Impact

- `apps/web/src/fsd/pages/library/{model,ui}/offers`, the `library`, `common`, `shops` and `eventShops` locale strings, and the pages that link to Offers.
- No API change.
