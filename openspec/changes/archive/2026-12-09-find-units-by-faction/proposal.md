## Why

Players search for a faction ("Black Legion") to see who fights for it, but navigation search only matched names, so a faction query found nothing.

## What Changes

- Navigation search (desktop dialog and phone Menu) lists **factions**: emblem, name, and its unit counts on the highlighted row. A faction matches by its localized name and its id's words ("Sisterhood", "Tau"). Opening one opens Library › Characters filtered to it.
- From three typed characters, a query naming a faction also lists that faction's characters, Machines of War and NPCs in their groups, after the units matched by name. When it names one faction best ("black legion", not "black"), every unit of that faction is listed, past the usual 5 per group.
- A unit listed only through its faction doesn't get "Create goal for <unit>" or "Find in Collection".
- `navigation_search_item_selected` reports `itemKind: "factions"` for a faction pick.

## Capabilities

### Modified Capabilities

- `app-navigation`: navigation search finds factions and their units.

## Impact

- `apps/web`: `app/layout` entity search (index, ranking, palette group and row), the analytics event's item kinds, and `nav.factionSearch` copy in every locale. No API change.
