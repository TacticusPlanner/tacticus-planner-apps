## Why

The first players using Guild War Offense reported friction that needs no API change: logging a second attack on the same enemy repeats every step, buff hints read as the whole 1-15 range (players see level 1 or 2: one or two zones giving the buff), Machines of War are judged against the cap by rarity although their abilities carry their power, the Owned only filter counts as active and is undone by Clear filters, and on phones the page is hard to follow (Start new war reads like logging an attack, the selection bar covers the list and the back-to-top button, and the target fields and attack log push the units down).

## What Changes

- Attack again on each logged attack picks its zone and rarity and carries its surviving enemy into the next attack, behind a Same enemy as before switch; a lost attack at the same target offers the same.
- Buff hints show the value at buff level 1 and its step per level ("10% (+5% per level) increased Armour.").
- A Machine of War is over or under the cap by its ability levels against each rarity's ability cap; its chip hint says so; the No Machine of War reminder counts the free ones that fit the cap.
- Show locked units (off by default) replaces Owned only; the Filters badge counts only changes from the Offense defaults and Clear filters returns to them.
- Phones and the page as a whole: Log attack is the toolbar's filled action and the units start with a hint; Start new war moves to a More war actions menu on the summary, shown as a button once every token is used; the two newest attacks show under the summary with All attacks (N); on phones the selection bar holds only the picked units and Log attack and keeps clear of the back-to-top button, the cap chips and MoW reminder show in the Log attack sheet, and the picked level, zone and rarity fold into one line.

## Capabilities

### Modified Capabilities

- `guild-war-offense`: Attack again, buff hints at level 1, Machine of War cap by abilities, Show locked units, and the phone layout.

## Impact

- `apps/web` only (`pages/guild-war`): new `repeat-attack` and `use-repeat-attack` models, `RepeatBanner` and `RecentAttacks`, the phone selection bar and target summary, and `guildWar` locale keys in every locale. No API change; the grid position, enemy health and saved buff levels wait for the API phase.
