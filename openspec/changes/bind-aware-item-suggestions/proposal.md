## Why

Mythic items bind to the first character who equips them. A bound item can only be equipped by that character until it is unbound in the Forge (Mythic ascension material + 100 Mythic salvage, `itemsConfig.json` `itemBinding`), or for free by binding a higher level copy of the same item in the same slot (game text `UI/ItemForgePanel_SoulBind_Tooltip_Description`). Suggestions didn't say that equipping a Mythic spare binds it, and it never offered the free same-item upgrade.

The Tacticus API doesn't expose bound state: inventory items are `{id, name, level, amount}` and unit items `{slotId, level, id, name, rarity}`. Only worn Mythic items are known to be bound (to their wearer).

## What Changes

- A row that equips a Mythic spare says it binds to the character; one that replaces a worn Mythic item with a higher level copy of the same item says it unbinds the old copy, which goes back to the spares for other characters.
- A worn Mythic item is still never swapped for a different item, only for a higher level copy of itself.
- A character is never planned two copies of the same Mythic item.
- An "About binding" popover explains binding, unbinding, and that the planner can't tell which spare Mythic items are already bound.

## Capabilities

### Modified Capabilities

- `item-suggestions`

## Impact

- `apps/web`: `pages/my-game` items model (`suggestions`), suggestion cards, `myItems.suggestions` copy in every locale. No API change.
