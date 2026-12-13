## MODIFIED Requirements

### Requirement: Default selection preserves campaign-only estimates

On a newly configured Unlock or Ascension goal, the control SHALL default to the Campaigns
group selected with the lowest-energy node(s) of each needed shard type pre-checked, and the
Onslaught and Shops groups unselected, so a goal the user does not further configure is estimated
from its lowest-energy campaign node(s) only. The one exception is a unit that no campaign node
drops regular shards for: when a daily shop offers its regular shards, the Shops group SHALL start
selected with every regular-shard offer checked (mythic-shard offers unchecked). The Edit goal
dialog SHALL keep the goal's saved selection either way.

#### Scenario: Fresh goal default

- **WHEN** a user enables an Unlock or Ascension goal and does not touch the acquisition-source
  control
- **THEN** the Campaigns group is selected with the default lowest-energy node(s) and the
  Onslaught and Shops groups are unselected

#### Scenario: No regression for campaign-only goals

- **WHEN** a goal's only selected source group is Campaigns
- **THEN** its shard need, energy, raid count, and completion date match the pre-change
  behavior for the same inputs

#### Scenario: Shop-only unit starts with its shop offers selected

- **WHEN** a user enables an Unlock or Ascension goal for a unit that no campaign node drops
  regular shards for (for example Kariyan, sold in the Guild War shop) and does not touch the
  acquisition-source control
- **THEN** the Shops group is selected with every regular-shard offer for the unit checked
- **AND** mythic-shard offers stay unchecked
- **AND** the goal's estimate counts those offers instead of reporting that no farming location
  provides its shards

## ADDED Requirements

### Requirement: A blocked unit's shards point to the Shops and Onslaught sources

When a goal is blocked because no accessible farming location provides a unit's shards (regular
or mythic), every place that lists that blocker with its unlock locations (the goal's status
details and the Insights "Can't be farmed" list) SHALL also say that shards bought in a shop or
earned in Onslaught count once that source is turned on under Acquisition sources in Edit goal.
An upgrade material's blocker SHALL NOT show this line.

#### Scenario: Shard blocker

- **WHEN** a goal is blocked on a unit's shards with no accessible farming location
- **THEN** the blocker row says "Get these shards from a shop or Onslaught? Turn that source on
  under Acquisition sources in Edit goal."

#### Scenario: Material blocker

- **WHEN** a goal is blocked on an upgrade material with no accessible farming location
- **THEN** the blocker row shows no Shops or Onslaught line
