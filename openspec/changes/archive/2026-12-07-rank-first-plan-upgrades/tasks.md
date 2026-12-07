## 1. Search

- [x] 1.1 `rankUpSteps` (entities): Unlock when locked, the ascension to `minProgressionForRank` when the rank is above the rarity cap, then each rank with no applied upgrades.
- [x] 1.2 `recommendUpgrades` scores rank-ups of one to three ranks (`rankChains`), plus Unlock alone for a locked unit; at most six ranks per unit.

## 2. Upgrades step

- [x] 2.1 `recommendationParts`: the rank reached, Unlock first, and the ascension it needs.
- [x] 2.2 Rows read "Rank to <rank>", "Ascends to <progression> first" / "Unlocks first" / "Unlocks and ascends to <progression> first", and "<N> farming days · ready about <date>"; copy in every locale.

## 3. Tests

- [x] 3.1 `rankUpSteps` (ascension added, none needed, locked unit, rank not above), recommendations are rank-ups with at most one ascension, `recommendationParts`.
