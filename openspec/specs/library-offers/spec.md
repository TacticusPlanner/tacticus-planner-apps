# library-offers Specification

## Purpose

The public Library › Offers page: every paid offer from the catalog's `offers` dataset with its Blackstone value, its dollar worth and its value for money, searchable and sortable, with a per-reward breakdown.

## Requirements

### Requirement: Library › Offers lists every offer with its Blackstone value

The application SHALL expose a public Offers page at `/library/offers`, reachable without signing in. It SHALL list every record of the catalog's `offers` dataset with its US price, its Blackstone value (`valueBs`), its worth in dollars (`valueBs` / 125) and its multiple (worth / price). When the dataset is absent the page SHALL show an empty state.

#### Scenario: Anonymous user sees list prices

- **WHEN** a signed-out user opens `/library/offers`
- **THEN** each offer shows its price, Blackstone value, dollar worth and multiple at list prices

### Requirement: Offers can be searched, filtered and sorted

The page SHALL filter offers by a text search over the offer id and reward types, by category, by kind of reward (orbs, upgrades, items, ability badges or MoW components) and by unit (a character or MoW whose shards the offer pays or that it unlocks), and SHALL sort by multiple (default, highest first), Blackstone value or price.

#### Scenario: Filter by category

- **WHEN** the user picks the category `HRE Offers`
- **THEN** only offers of that category are listed

#### Scenario: Filter by unit

- **WHEN** the user picks Zapspitta in the Unit filter
- **THEN** only offers paying `shards_orksWeirdboy` are listed

#### Scenario: Filter by kind of reward

- **WHEN** the user picks Orbs in the Reward filter
- **THEN** only offers paying ascension orbs are listed

### Requirement: An offer's detail explains its value

Opening an offer SHALL list each reward with its quantity (a range when `min` differs from `max`), its Blackstone price per unit, its total and its basis, and SHALL mark rewards without a price as unpriced. Rewards expanded from a bonus SHALL say what they come from.

#### Scenario: Unpriced reward

- **WHEN** an offer pays event points
- **THEN** the detail lists them as unpriced and the offer's value excludes them

### Requirement: Offers are named by the game's shop titles

The page SHALL name an offer by the title the game's shop shows for it (the `offerTitles` namespace) in the player's language, followed in parentheses by what tells offers sharing that title apart: a calendar offer's day, a Power Level offer's level, a Quest bundle's event number, a campaign offer's campaign with its rarity and size, or another event offer's name built from its id. An offer the game gives no title, and a campaign hero unlock, SHALL keep the name built from its id.

#### Scenario: Game title

- **WHEN** the list shows `product_elder_leg_chaos_loot_shd` in English
- **THEN** it is named "Legendary Chaos Loot"

#### Scenario: Quest bundle

- **WHEN** the list shows `realMoneyProduct_lhe_adventure_bundle_91`
- **THEN** it is named "Zapspitta Quest Bundle (event 91)"

#### Scenario: No game title

- **WHEN** the list shows the battle pass `product_bp_44`, which the shop titles only on the home screen
- **THEN** it is named "Battle pass 44"

### Requirement: Offers can be filtered by kind of event

The page SHALL filter offers by kind of event, or by offers not tied to an event, carried in the URL as `event`. The text search SHALL also match an offer's event name.

#### Scenario: Not tied to an event

- **WHEN** the user picks Event "Not tied to an event"
- **THEN** only offers that no event sells are listed

#### Scenario: Search by event name

- **WHEN** the user searches "quest event"
- **THEN** the Quest event's offers are listed

### Requirement: Event names carry the featured hero

A battle pass, Quest event, Hero Release Event or Legendary Event pass section SHALL name its featured hero after the event name: the Hero Release Event's own hero, else the hero whose shards the event's offers pay most.

#### Scenario: Quest event with its hero

- **WHEN** Quest event 91's bundle pays Zapspitta shards
- **THEN** its section is titled "Quest event 91 (Zapspitta)"

### Requirement: Free and non-money offers are listed with their cost

The page SHALL list offers bought with Blackstone, an event or loyalty currency, or free, showing their cost (currency icon and amount, or "Free"). A shop product's value for money, other than an event's chest, SHALL be its Blackstone value over its cost in Blackstone, and sorting by price SHALL compare that cost at 125 Blackstone per dollar. A free offer and a cost with no Blackstone price SHALL have no value for money.

#### Scenario: Blackstone shop crate

- **WHEN** the Mythic Crate costs 4,999 Blackstone and is worth 7,298
- **THEN** its row shows the Blackstone icon with 4,999 and 1.5×

#### Scenario: Free battle pass track

- **WHEN** a battle pass's free track is listed
- **THEN** it is named "Battle pass 44 free track", shows "Free", and has no value for money

### Requirement: Shop products group under their event

Blackstone Week calendar offers SHALL form one Blackstone Week section by day; loyalty currency packs SHALL join their season's group. The chests an event's own currency buys (seasonal progress chests, Legendary Event progress chests, HRE crates) SHALL be a group of their own right after the event's offers, titled with the event and "chests" or "crates", closed until opened, with the whole chain in the order it opens: by week, then by number, whatever the sort.

#### Scenario: Legendary Event chests

- **WHEN** `product_leg_event_16_progress_chest_01` is listed
- **THEN** it is the first row of the "Legendary Event 16: chests" group, named "Chest 1"

#### Scenario: Hero Release Event crates

- **WHEN** Hero Release Event 47 has 38 crates
- **THEN** its crates group lists crates 1 to 38 in order, with no "Show more" button

### Requirement: A subscription shows its daily delivery

A reward with `days` SHALL show its per-day amount and number of days in the offer's details.

#### Scenario: Blackstone subscription

- **WHEN** the subscription's reward is 1,800 Blackstone over 30 days
- **THEN** its line reads "60 a day for 30 days"

### Requirement: Offers are shown in sections by when their event runs

The page SHALL group the filtered offers by the event that sells them, or by category when no event does, and SHALL show the groups in these sections, leaving empty ones out: On now, Coming up, Not tied to an event, No date yet, Past events. Groups in On now SHALL start open and be ordered by their best offer for the chosen sort; Coming up SHALL be ordered by start, Past events by end, latest first. The last three sections SHALL start folded, unless a search or filter leaves three or fewer groups, which SHALL all start open. What the player opened or closed SHALL stay so when the sort or the prices change.

#### Scenario: A running and an ended event

- **WHEN** battle pass 44 runs today and battle pass 43 ended on Dec 20
- **THEN** battle pass 44 is open under On now and battle pass 43 is under the folded Past events

#### Scenario: Changing the sort

- **WHEN** the player opens a group and then changes Sort or Prices
- **THEN** the group is still open

### Requirement: Today's free gifts come first

While an event sells offers day by day, On now SHALL start with the free offers of today under "Free today". The event's group SHALL show today's offers and those of the whole event, and SHALL fold the other days' offers behind one button.

#### Scenario: Advent calendar

- **WHEN** a player opens the page on Dec 22
- **THEN** the free gift of Advent day 22 is under Free today, and the Advent group shows the paid offers of day 22 and a button for the other days

### Requirement: An event group summarises its offers and today

A group SHALL be titled with its event's or category's name and icon and SHALL summarise when the event ends, started or ended (when known), the calendar's day today, its number of offers and its best value for money among offers bought with money or Blackstone.

#### Scenario: Event currency chests do not count

- **WHEN** an event's best multiple is a chest bought with event currency
- **THEN** the summary's "up to" figure is that of the best offer bought with money or Blackstone

### Requirement: Events are dated from the calendar, the event shops and their ids

A battle pass, Quest event, Hero Release Event or Legendary Event SHALL be dated from the events calendar by its featured hero, a home screen event by its definition and variant, and a season by its event shop or Survival event, else by the month in its id. One numbered below an event the calendar dates SHALL be shown as ended. An Advent calendar SHALL run Dec 1–24. A campaign event SHALL be shown as running only when the player's synced game says so. An event with no date SHALL be listed under No date yet.

#### Scenario: Holidays from the event shop

- **WHEN** the event shops date Holidays 2026 from Dec 25 and today is Dec 22
- **THEN** its group is under Coming up and says "Starts Dec 25"

#### Scenario: Battle pass the calendar no longer lists

- **WHEN** the events calendar dates battle passes 43 and 44 but not 42
- **THEN** battle pass 42's group says "Ended" under Past events

### Requirement: An offer's sizes are one deal

Offers that differ only in the size the game shows (the `LD`, `MD`, `HD`, `SHD` and tier parts of their ids) SHALL be one row with every price, the range of each reward's amount and the text that the game shows the player one of these sizes. The details SHALL have a Size select whose choice sets the price, value and rewards shown. The page SHALL say that the game picks which offers and sizes each player sees.

#### Scenario: Four sizes

- **WHEN** a deal is sold at $3.99, $7.99, $15.99 and $23.99
- **THEN** it is one row priced "$3.99–$23.99" that lists the four prices, and its details show one size at a time

### Requirement: An offer has a verdict

A row and the details SHALL show an offer's multiple with one decimal and a verdict judged by that figure: Great from 2.0×, Fair from 1.0×, Poor below. When some rewards have no price the multiple SHALL read "at least", with a verdict only when it is Great. When no reward has a price the offer SHALL read "Not valued", with no multiple, worth or days of energy. An event's chest SHALL have no multiple and no verdict, in its row or its details, as its currency is earned by playing.

#### Scenario: Rounded to 2.0

- **WHEN** an offer is worth 1.97 times its price
- **THEN** it reads "2.0×" and Great

#### Scenario: Nothing priced

- **WHEN** a Legendary Event pass pays only rewards with no price
- **THEN** its row says "Not valued"

#### Scenario: Event chest

- **WHEN** a player opens the details of an HRE crate
- **THEN** they see its price in HRE currency and its Blackstone value, and no value for money

### Requirement: Every reward has a name

The page SHALL name every reward type of the offers dataset in the player's language and SHALL never show a raw type.

#### Scenario: A type with no name

- **WHEN** the tests meet a reward type of their dataset sample with no name
- **THEN** they fail

### Requirement: Offers link to units and events and back

An offer's details SHALL link to the Library page of the units it pays (when there are at most two) and to the planner's page for its event when the player can open it. Character, MoW, Hero Release Event, Quest and Legendary Event pages SHALL link to the offers filtered for that unit or kind of event.

#### Scenario: From a hero to its offers

- **WHEN** a player presses See offers on Baldr's Library page
- **THEN** the Offers page opens with the Unit filter set to Baldr

### Requirement: An event's chests add up

A chest's row SHALL show every reward, its cost and the cost of the chain up to and including it, counted from the first chest of its week and unaffected by a search or filter. The group SHALL summarise how many chests it lists and, while it lists the whole chain, what the chain costs in all. A chest the game data has no cost for SHALL show none rather than "Free".

#### Scenario: Second crate

- **WHEN** crate 1 costs 100 and crate 2 costs 120
- **THEN** crate 2's row shows 120 and "220 up to here"

### Requirement: Event currency has its event's icon

Hero Release Event and Legendary Event currency SHALL be shown with the icon of the featured hero's faction (Oaths for the Adeptus Astartes, Dark Blessings for the Lost and the Damned), and with the game's generic event currency icon where the event names no hero or the game has no icon for the faction.

#### Scenario: Reszan's event

- **WHEN** the crates of the event featuring Reszan, an Adeptus Astartes hero, are listed
- **THEN** their costs show the Oath seal
