## ADDED Requirements

### Requirement: HSE rows show points per raid and per energy

Each row of the farm list and of the "Ignore goals" list SHALL show, beside its total points, the points per raid and the points per energy (points per raid divided by the battle's energy cost, at most two decimals), in either sort. They say what the total is made of, so rows still show no raid count or energy. On a phone they SHALL take a line of their own under the row, with the energy per item when the list shows it.

#### Scenario: Points per raid and per energy

- **GIVEN** a location that earns 20 points per raid, costs 6 energy and is planned for 3 raids
- **WHEN** the farm list renders, in either sort
- **THEN** its row shows 60 points, 20 points per raid and 3.33 points per energy (20 / 6), and no raid count or energy

#### Scenario: Rates on a phone

- **WHEN** the farm list or the "Ignore goals" list renders at a phone width
- **THEN** each row's points per raid and per energy are on a line under its total points and drop
