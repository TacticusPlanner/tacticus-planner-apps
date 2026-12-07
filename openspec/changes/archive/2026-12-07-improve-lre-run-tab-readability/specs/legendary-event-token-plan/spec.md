## ADDED Requirements

### Requirement: Next token card reading order

The Next token card SHALL show its token in this order, on desktop and mobile alike: the battle ("<Lane> · Battle N") as a level-3 heading in the card's largest text (20px, semibold) with "+P points" beside it in the same size; the objectives it clears, each with a 24px icon and its name at 14px; the team button with the members' portraits at 40px (`portrait-sm`), then the team name and the missions button; then the clear band, the Maybe flag and the reason line at 14px.

#### Scenario: Battle leads the card

- **WHEN** the run tab renders the worked Uthar Alpha example
- **THEN** the token's first heading reads "Alpha · Battle 3" with "+240 points" beside it, followed by defeat-all, Ultramarines and Melee, then team Melee's three portraits and name, then "Most points available now"

#### Scenario: Narrow phone

- **GIVEN** a 360px wide phone and a token whose team is named "No Bolter + Healer + Min 3 hits"
- **WHEN** the card renders
- **THEN** the points wrap under the battle, the team name wraps beside the portraits, and nothing scrolls horizontally

### Requirement: Token rows read at touch size on a phone

On a phone the Up next and Token plan rows, run section headers and team headers SHALL use 16px text with a touch pointer and 14px with a mouse; the desktop row grid SHALL keep 14px. The portraits beside a team name in the Token plan SHALL be 32px (`portrait-xs`).

#### Scenario: Rows on a phone

- **GIVEN** a phone with a touch pointer
- **WHEN** the Token plan is expanded
- **THEN** its run header, team header and rows read at 16px and the team's portraits are 32px
