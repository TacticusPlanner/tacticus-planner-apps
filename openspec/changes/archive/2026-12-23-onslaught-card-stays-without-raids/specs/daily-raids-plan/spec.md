## ADDED Requirements

### Requirement: Schedule has a plan while any day has work

Schedule SHALL show its day cards whenever at least one day of the plan has a raid, a shop purchase or an Onslaught run, even when today has none. It SHALL show its "nothing to farm" state only when no day has any of them and there is no blocked goal to report.

#### Scenario: Raids start tomorrow

- **GIVEN** every node the in-scope goals farm is raided out today
- **WHEN** Schedule renders
- **THEN** Day 2 lists the raids that continue tomorrow

#### Scenario: A shop-only goal with no offer today

- **GIVEN** the only in-scope goal is supplied by a shop offer that comes tomorrow
- **WHEN** Schedule renders
- **THEN** Day 2 shows its "Shops" section
