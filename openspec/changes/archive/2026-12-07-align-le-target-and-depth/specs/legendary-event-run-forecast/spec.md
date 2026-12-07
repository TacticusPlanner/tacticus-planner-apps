## ADDED Requirements

### Requirement: The forecast header says when the last run plays no tokens

When the last run of a known run forecast uses no token and is not Done, the Run forecast header SHALL end with "· no tokens planned in run N", so its points read as the earlier runs'.

#### Scenario: Run 3 plays nothing

- **GIVEN** the token plan spends every planned token in run 2
- **WHEN** the Run forecast header renders
- **THEN** it reads "By the end of run 3: 16,276 points · Blue star 200 shards short · no tokens planned in run 3"
