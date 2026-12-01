## 1. Insights holding back

- [x] 1.1 `GoalResourceDetails`: a plan resource's icon that opens `PlannedMaterialDetails` (upgrade or shard visual), plain icon for an unknown upgrade.
- [x] 1.2 Bottleneck and "Can't be farmed" rows use it, with the materials card's plan line for upgrades.

## 2. Used-up nodes

- [x] 2.1 `planCellAlternatives` flags exhausted nodes (`exhausted`) instead of dropping them; order raidable, used up, locked.
- [x] 2.2 Material details render them muted with "Used up today"; copy in every locale.
- [x] 2.3 Tests: model, details popover, holding-back card.
