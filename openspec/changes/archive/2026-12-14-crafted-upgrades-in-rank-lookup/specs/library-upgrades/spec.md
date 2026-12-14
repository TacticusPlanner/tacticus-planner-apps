## ADDED Requirements

### Requirement: Crafted details show the energy to craft one

The Library details of a crafted material SHALL show, under its recipe, the energy to farm its parts: its recipe reduced to basic materials, each at the battle with the lowest energy per drop on average, reached or not. A part no battle drops SHALL be left out and the energy marked "+". When no part is farmable it SHALL say that no battle drops its parts.

#### Scenario: Energy to craft

- **GIVEN** a crafted material made of 2 of a basic material that drops at 50% from a 6-energy battle
- **WHEN** the player opens it on Library › Upgrades
- **THEN** its details read "24 energy to farm its parts"
