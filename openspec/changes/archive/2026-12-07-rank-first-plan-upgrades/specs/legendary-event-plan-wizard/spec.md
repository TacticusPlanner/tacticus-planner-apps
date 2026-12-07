## ADDED Requirements

### Requirement: Upgrades step rows read as the rank reached

Each recommendation row SHALL lead with the rank it reaches ("Rank to Diamond III"), or Unlock for Unlock alone, then say what comes first when it applies ("Ascends to <progression> first", "Unlocks first", "Unlocks and ascends to <progression> first"), then its farming days and ready date ("2 farming days · ready about Dec 9").

#### Scenario: A row says what comes before the rank

- **GIVEN** a recommendation ranks an Epic Gold1 unit to Gold3 in 12 farming days, ready 19 December
- **WHEN** the Upgrades step shows it
- **THEN** the row reads "Rank to Gold III", "Ascends to Legendary Red Three Stars first" and "12 farming days · ready about Dec 19"
