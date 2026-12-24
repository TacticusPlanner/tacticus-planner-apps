## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Library › Offers lists every offer with its Blackstone value

The application SHALL expose a public Offers page at `/library/offers`, reachable without signing in. It SHALL list every record of the catalog's `offers` dataset with its US price, its Blackstone value (`valueBs`), its worth in dollars (`valueBs` / 125) and its multiple (worth / price). When the dataset is absent the page SHALL show an empty state.

#### Scenario: Anonymous user sees list prices

- **WHEN** a signed-out user opens `/library/offers`
- **THEN** each offer shows its price, Blackstone value, dollar worth and multiple at list prices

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
