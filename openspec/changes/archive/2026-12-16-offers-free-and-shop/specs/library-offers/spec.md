## ADDED Requirements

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
