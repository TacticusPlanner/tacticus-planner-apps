## ADDED Requirements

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
