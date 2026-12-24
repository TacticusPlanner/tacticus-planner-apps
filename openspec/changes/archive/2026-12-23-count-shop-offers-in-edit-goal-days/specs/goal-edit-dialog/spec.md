## ADDED Requirements

### Requirement: The Edit goal days count the selected Mythic-material shop offers

The days of the Edit goal estimate SHALL count the Mythic-material shop offers the draft uses (the ticked ones, or every offer while nothing was chosen) as energy-free daily supply, by the rule of `goal-farming-estimates`. A material that only a used offer supplies SHALL NOT be reported as having no farming location. While the shop offers of a needed material are loading or unavailable, no days SHALL show. The days count the goal alone, so the note under a Rank goal's days SHALL say that they may change with the energy and shop offers other goals use.

#### Scenario: A Mythic material only shops sell

- **GIVEN** an Upgrade goal still needs 6 Venerable Battle Marks and a Guild shop offer sells 2 every Tuesday and none on other days
- **WHEN** the user opens Edit goal with only that offer ticked
- **THEN** the estimate says it takes three Tuesdays, so 15 to 21 days depending on today's weekday

#### Scenario: The offer is unticked

- **GIVEN** the same dialog
- **WHEN** the user unticks the Guild offer
- **THEN** the estimate says that no accessible farming location provides a required resource
