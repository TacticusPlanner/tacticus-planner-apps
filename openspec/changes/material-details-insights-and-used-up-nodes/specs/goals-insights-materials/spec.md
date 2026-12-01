## ADDED Requirements

### Requirement: Holding-back material icons open their material details

On Plan > Insights "What's holding you back", the icon of each "Bottlenecks" row and of each "Can't be farmed" row that names a resource (an upgrade material, or a unit's shards) SHALL open the same material details as a materials card row (see "A material row opens its material details"): a popover on desktop, a bottom sheet on a phone, loading the raid plan only when opened. Their "In your plan" line SHALL show the materials card's estimate for an upgrade it lists ("Not in your plan" when that row has none), and the plan run's own line otherwise. An upgrade the catalog doesn't know yet SHALL keep its plain icon.

#### Scenario: Bottleneck icon

- **GIVEN** Plasma Core is a bottleneck that also drops at a node the player has reached
- **WHEN** the player clicks its icon under "Bottlenecks"
- **THEN** Plasma Core's details open, listing that node under "Also available from"

#### Scenario: Can't be farmed icon

- **GIVEN** a material no reachable node drops is listed under "Can't be farmed"
- **WHEN** the player taps its icon on a phone
- **THEN** its details open in a bottom sheet, with its locked nodes and how far away each is, and "In your plan: can't be farmed"
