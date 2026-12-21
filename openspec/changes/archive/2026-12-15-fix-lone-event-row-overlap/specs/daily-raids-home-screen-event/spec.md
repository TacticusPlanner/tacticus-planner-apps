## ADDED Requirements

### Requirement: A lone HSE row's badges never cover its name

When a row that names its location in full (alone in its campaign group) does not fit its name and its goals, points and drop on one line, the goals, points and drop SHALL wrap onto the next line under the name and SHALL NOT be drawn over it. A row that fits SHALL stay on one line.

#### Scenario: A lone row's badges wrap under its name on a phone

- **GIVEN** a phone-width HSE farm list whose row for Fall of Cadia Mirror Elite 39 is alone in its group and feeds three goals
- **WHEN** the list renders
- **THEN** the row shows the campaign icon and "Fall of Cadia Mirror Elite 39" on its first line and the goal portraits, points and drop on the next, with nothing drawn over the name

#### Scenario: A lone row that fits stays on one line

- **GIVEN** a desktop-width HSE farm list with the same lone row
- **WHEN** the list renders
- **THEN** the name, goal portraits, points and drop share one line
