# quest-event-rewards Specification

## Purpose

Shows what a Quest Event pays: the 17 crates and their rewards, the featured-hero shards earned from medals (with the Quest Bundle), what those shards mean for the hero, and a shortcut to plan them as a goal.

## Requirements

### Requirement: The rewards card lists the crate track

The Quest tab SHALL show a rewards card listing the 17 `quest-crates` records in order, each with its rewards as icons with amounts (an orb or badge with a null `alliance` uses the featured hero's alliance). Each reward icon, and each icon of the "Still to earn" strip, SHALL be a hint naming the reward and its amount: a tooltip on hover and focus, a popover on tap. Crates the current total reaches SHALL be marked opened with their points and accessible text; the next crate SHALL be highlighted with only the points still needed; later crates SHALL show their points. On both layouts the card SHALL follow the attempts card; on mobile it SHALL be a disclosure, collapsed by default.

#### Scenario: Next crate highlighted

- **GIVEN** a total of 2,300, with crate 5 at 2,000 and crate 6 at 2,500
- **THEN** crates 1 to 5 are marked opened and crate 6 shows "200 points to go" without repeating its 2,500 points

#### Scenario: Crates unavailable

- **GIVEN** `quest-crates` failed to load
- **THEN** the card shows an error with Retry, and the shard section still renders

### Requirement: Featured-hero shards come from won battles, plus 2 per medal with the bundle

Shards **earned** SHALL be 1 for each of the 17 battles with at least 1 medal, plus, with the Quest Bundle, 2 for each medal. The **maximum** SHALL be 17 without the bundle and 17 + 2 × 51 = 119 with it. The card SHALL show earned, maximum and still reachable (maximum minus earned). The bundle toggle SHALL sit in the tracking section (spec: quest-event-tracker), be stored in the occurrence's progress entry as `bundle` and default to off.

Assumptions:

- A battle's featured-hero shard is its first-medal reward, x1 (datamine `linearHeroEvent` `loot.star1`; the second and third medals pay XP and an ability badge), and the bundle adds 2 shards per medal (`offerBundleBonus.rewardsPerStar`; wiki Quest page).

#### Scenario: Bundle on

- **GIVEN** 30 medals entered over 10 battles
- **WHEN** the player turns the bundle on
- **THEN** the card shows "70 earned · 119 max · 49 still reachable"

### Requirement: The card says what the shards mean for the featured hero

When the hero is not owned, the card SHALL compare the player's shards plus the maximum with the unlock cost from `unlock-shard-costs` for the hero's starting rarity, and say "Unlocks Nubari" or "N shards short of unlocking". When the hero is owned, it SHALL walk `ascension-costs` from the hero's current progression and list the steps (stars and ascensions) that the current shards plus the maximum cover, noting that orbs are also needed and not counted. Earned shards SHALL be shown on the same walk as "reached so far". Missing synced data SHALL show the shard numbers only.

#### Scenario: Not owned

- **GIVEN** Nubari is not owned, the player has 12 shards, the unlock costs 40 and the bundle is off
- **THEN** the card says "11 shards short of unlocking Nubari" (12 + 17 − 40)

### Requirement: A goal can be created or opened for the featured hero

The card SHALL show "Create goal", which opens the Create goal sheet prefilled with the featured hero and an Unlock goal (not owned) or an Ascension goal to the last step the maximum covers (owned). When the player has an active Unlock or Ascension goal for that hero, the card SHALL show "Open goal" instead, opening it in the Edit goal dialog. In a preview or for a browsed quest the action SHALL still show.

#### Scenario: Existing goal

- **GIVEN** an active Ascension goal for Nubari
- **THEN** the card shows "Open goal", which opens that goal's Edit dialog

### Requirement: Rewards copy is localized

All rewards copy SHALL be localized in en, de, es and fr in the `quest` namespace, and the Quest tour SHALL gain a rewards step on both viewports.

#### Scenario: Tour step

- **WHEN** the tour runs on mobile
- **THEN** the rewards step targets the collapsed rewards disclosure

### Requirement: Rewards still to earn are grouped like the Goals page

The "Still to earn" strip SHALL show the medals left, the featured hero's shards left with the hero's shard icon, the crates left, and the unopened crates' contents as the Goals page's resource chips (the shared `ResourceChipList`): one chip per reward type, and a type that comes in two or more rarities (XP books, ability badges, ascension orbs) folded into one chip with the summed amount (a range when the crates give one) that opens each rarity in a popover. Ascension orbs SHALL draw the alliance emblem on the rarity orb, here and wherever the app shows an orb of a known alliance.

#### Scenario: Several XP book rarities

- **GIVEN** unopened crates holding Uncommon, Rare and Mythic XP books
- **WHEN** the player taps the XP books chip
- **THEN** a popover lists each rarity with its amount

### Requirement: The Quest Bundle has an offer card

When the catalog serves the quest's `bundle`, the page SHALL end with a Quest Bundle card, like Survival's offers: its US price, that it is bought once per quest, what the purchase pays at once (each reward with its icon and amount) and the featured hero's shards per medal with the total over 51 medals. The header's "Quest Bundle" label SHALL be a link that scrolls to it. With synced player data the card SHALL show the hero's progression now (or "Not owned"), where the quest's full shards take it, and where they take it with the bundle. It SHALL list the hero's other regular-shard sources as counts ("N campaign nodes · M shop offers", or that quests are the only source); "Where to get them" SHALL open each campaign node with its drop chance and energy per shard and each shop offer with its price, without needing a goal plan.

#### Scenario: Parasite bundle

- **GIVEN** the Parasite of Mortrex bundle at 1999 cents with 2 shards per medal
- **THEN** the card shows "$19.99" and "+102" shards over 51 medals

#### Scenario: Progression and other sources

- **GIVEN** Parasite of Mortrex at Epic 2 red stars with two campaign nodes and one shop offer for its shards
- **THEN** the card shows Now Epic 2, after the quest "no new star", with the bundle Epic 3, and "2 campaign nodes · 1 shop offer"
- **WHEN** the player taps "Where to get them"
- **THEN** the details list both nodes with their chance and energy per shard and the shop offer with its price

### Requirement: Each shard source shows what matching the bundle takes

"Where to get them" SHALL show, for each source on its own, what getting the bundle's shards (shards per medal × 51) takes: for a campaign node, the days at its daily attempts and the energy; for a shop offer, the days at its expected daily supply and the currency, or "not in stock" when it has none.

#### Scenario: A node

- **GIVEN** a node with a 50% chance, 6 attempts a day and 10 energy per raid, and the bundle's 102 shards
- **THEN** the node shows "about 34 days" and 2,040 energy

#### Scenario: A rare shop offer

- **GIVEN** a Rogue Trader offer of 5 shards for 20 currency, in stock 10% of Mondays
- **THEN** it shows about 1,428 days, so the player sees it is no real source
