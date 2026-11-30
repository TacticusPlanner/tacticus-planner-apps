## ADDED Requirements

### Requirement: Today's raids can be sorted by rarity

Dailies › Raids SHALL offer Sort, a labelled segmented control in the page toolbar's View slot after Group by (behind the View button on mobile), with **Time to finish** (the default) and **Rarity**. Today's plan and Bonus Raids SHALL follow it; the Raids Plan, HSE, HRE and Home's raids widget SHALL keep their own order. With Rarity, the upgrades inside each goal group (or the one Combine goals list) SHALL be ordered by rarity, Mythic first, with upgrades of the same rarity in the Time to finish order, and shards after every upgrade. With Campaign grouping, rows SHALL follow the same order, and a campaign group SHALL NOT pull a lower-rarity row above a higher-rarity one. The sort SHALL only change the display order: goal priority between goal groups, the energy spent and the raids planned SHALL stay the same, and Bonus Raids' top-entries cut SHALL still be taken from the plan's order. The choice SHALL be remembered in that browser (an unknown stored value reads as Time to finish). Each change SHALL report `daily_raids_sort_changed` with the picked sort and nothing else; picking the current sort again reports nothing.

#### Scenario: Sorting a goal's upgrades by rarity

- **GIVEN** a goal whose plan today raids a Common upgrade (4 days to finish), a Legendary upgrade (3 days), a Mythic upgrade (2 days) and the unit's shards (5 days)
- **WHEN** the player picks Rarity on Dailies › Raids
- **THEN** Today lists the Mythic, Legendary and Common upgrades, then the shards, `daily_raids_sort_changed` is reported with `rarity`, and reloading keeps Rarity picked

#### Scenario: Sorting across goals

- **GIVEN** Combine goals is on and Rarity is picked
- **WHEN** Today shows the plan
- **THEN** every in-scope goal's upgrades are listed in one list, highest rarity first
