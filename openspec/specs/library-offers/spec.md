# library-offers Specification

## Purpose

The public Library › Offers page: every paid offer from the catalog's `offers` dataset with its Blackstone value, its dollar worth and its value for money, searchable and sortable, with a per-reward breakdown.

## Requirements

### Requirement: Library › Offers lists every offer with its Blackstone value

The application SHALL expose a public Offers page at `/library/offers`, reachable without signing in. It SHALL list every record of the catalog's `offers` dataset with its US price, its Blackstone value (`valueBs`), its worth in dollars (`valueBs` / 130) and its multiple (worth / price). When the dataset is absent the page SHALL show an empty state.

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

### Requirement: Offers are grouped by event

The page SHALL always show the filtered offers in sections, one per event that sells them, read from the offer id or from the API's `eventKind` and `eventNumber`. Offers that no event sells SHALL be grouped by category. Sections SHALL start closed, except when there are three or fewer, and the sort SHALL order the offers within a section.

#### Scenario: Grouped page

- **WHEN** a battle pass, a Quest bundle and a Blackstone pack are listed
- **THEN** the sections are "Battle pass 44", "Quest event 91" and "Blackstone", all open

#### Scenario: Many groups start closed

- **WHEN** four groups are listed
- **THEN** every section is closed, and opening one lists its offers

#### Scenario: Event kinds

- **WHEN** offers of a seasonal event, the Advent calendar, a Hero Release Event, a Legendary Event pass, a home screen event or a campaign event are listed
- **THEN** each event's offers share one section

### Requirement: Event sections are ordered by kind of event

Sections SHALL be shown under a heading per kind of event, in this order: seasonal events, Advent calendars, battle passes, Hero Release Events, Quest events, Legendary Event passes, campaign events, home screen events, then offers not tied to an event. Within a kind, running and upcoming events SHALL come first and ended events last, then newest first as far as the ids tell, then by name.

#### Scenario: Kind headings

- **WHEN** a battle pass, a Quest bundle and a Blackstone pack are listed
- **THEN** the headings are "Battle passes", "Quest events" and "Not tied to an event"

#### Scenario: Newest season first

- **WHEN** the July 2026, December 2026 and Holidays 2026 seasons are listed
- **THEN** Holidays 2026 comes first and July 2026 last

### Requirement: An event section summarises its offers

An event section SHALL be titled with the event's name and SHALL summarise when the event ends, started or ended (when known), its number of offers, its calendar days and its best value for money. A calendar's offers SHALL be listed in day order.

#### Scenario: Calendar days

- **WHEN** Advent calendar offers of days 2, 1 and 2 are listed
- **THEN** their section lists day 1 first and says 2 days

### Requirement: An event shows whether it has ended

A battle pass, Quest event or Hero Release Event SHALL be dated from the events calendar, matched by its featured hero (for a Hero Release Event, the hero of that event number), and shown as running, upcoming or ended; one numbered below an event the calendar dates SHALL be shown as ended. A month's season SHALL be shown as ended once its month is over, Holidays once the next January is over, and an Advent calendar after Christmas. Other events SHALL show no status.

#### Scenario: Past battle pass

- **WHEN** the events calendar has battle pass 43's hero from Nov 15 to Dec 20, 2026 and today is Dec 16
- **THEN** its section says "Ends Dec 20"; on Dec 21 it says "Ended Dec 20" and moves below newer passes

#### Scenario: Battle pass the calendar no longer lists

- **WHEN** the events calendar dates battle passes 43 and 44 but not 42
- **THEN** battle pass 42's section says "Ended"

#### Scenario: Past season

- **WHEN** July 2026 season offers are listed in December 2026
- **THEN** their section says "Ended"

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

The page SHALL list offers bought with Blackstone, an event or loyalty currency, or free, showing their cost (currency icon and amount, or "Free"). A shop product's value for money SHALL be its Blackstone value over its cost in Blackstone, and sorting by price SHALL compare that cost at 130 Blackstone per dollar. A free offer and a cost with no Blackstone price SHALL have no value for money.

#### Scenario: Blackstone shop crate

- **WHEN** the Mythic Crate costs 4,999 Blackstone and is worth 7,298
- **THEN** its row shows the Blackstone icon with 4,999 and 1.5×

#### Scenario: Free battle pass track

- **WHEN** a battle pass's free track is listed
- **THEN** it is named "Battle pass 44 free track", shows "Free", and has no value for money

### Requirement: Shop products group under their event

Blackstone Week calendar offers SHALL form one Blackstone Week section by day; seasonal progress chests and loyalty currency packs SHALL join their season's section; Legendary Event progress chests SHALL join their Legendary Event's section; HRE crates SHALL join their Hero Release Event's section.

#### Scenario: Legendary Event chests

- **WHEN** `product_leg_event_16_progress_chest_01` is listed
- **THEN** it is in the "Legendary Event 16" section, named "Chest 1"

### Requirement: A subscription shows its daily delivery

A reward with `days` SHALL show its per-day amount and number of days in the offer's details.

#### Scenario: Blackstone subscription

- **WHEN** the subscription's reward is 1,800 Blackstone over 30 days
- **THEN** its line reads "60 a day for 30 days"
