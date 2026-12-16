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

The page SHALL filter offers by a text search over the offer id and reward types, and by category, and SHALL sort by multiple (default, highest first), Blackstone value or price.

#### Scenario: Filter by category

- **WHEN** the user picks the category `HRE Offers`
- **THEN** only offers of that category are listed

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
