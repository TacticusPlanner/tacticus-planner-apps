## MODIFIED Requirements

### Requirement: Featured-hero shards come from won battles, plus 2 per medal with the bundle

Shards **earned** SHALL be 1 for each of the 17 battles with at least 1 medal, plus, with the Quest Bundle, 2 for each medal. The **maximum** SHALL be 17 without the bundle and 17 + 2 × 51 = 119 with it. The card SHALL show earned, maximum and still reachable (maximum minus earned). The bundle toggle SHALL sit in the tracking section (spec: quest-event-tracker), be stored in the occurrence's progress entry as `bundle` and default to off.

Assumptions:

- A battle's featured-hero shard is its first-medal reward, x1 (datamine `linearHeroEvent` `loot.star1`; the second and third medals pay XP and an ability badge), and the bundle adds 2 shards per medal (`offerBundleBonus.rewardsPerStar`; wiki Quest page).

#### Scenario: Bundle on

- **GIVEN** 30 medals entered over 10 battles
- **WHEN** the player turns the bundle on
- **THEN** the card shows "70 earned · 119 max · 49 still reachable"
