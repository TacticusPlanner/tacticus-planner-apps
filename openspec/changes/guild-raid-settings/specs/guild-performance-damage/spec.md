## MODIFIED Requirements

### Requirement: An encounter list selects what the detail shows

A 300px list SHALL show "All encounters" first and selected by default. Then each boss of the filter follows, the highest set first (Mythic 3, Mythic 2, Mythic 1, Legendary 5, …), with its primes indented under it, left then right. Each row SHALL show the encounter icon (bordered in its slot colour), name, rarity and set, hits, and guild average. Selecting a row SHALL set `encounter` to the enemy's position (`<Difficulty>:<set>:<encounterIndex>`), so two primes with the same unit are two rows. At Own hits only, rows show only the guild average.

#### Scenario: Prime under its boss

- **GIVEN** a filter with `enc=all` covering Legendary Magnus and its left prime
- **WHEN** the list is shown
- **THEN** the left prime's row sits indented under Magnus's row

#### Scenario: Highest set first

- **GIVEN** a filter covering Legendary 4 and 5 and Mythic 1 to 3
- **WHEN** the list is shown
- **THEN** the bosses read Mythic 3, Mythic 2, Mythic 1, Legendary 5, Legendary 4 under "All encounters"
