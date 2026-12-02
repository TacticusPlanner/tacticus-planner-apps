## ADDED Requirements

### Requirement: Suggestions rank spares by the Power they add

Items › Suggestions SHALL fill or improve each character's slot with the eligible spare that raises the character's in-game Power most, scoring each candidate with the spares already planned for the character's other slots and what the rest wear. Spares with equal Power SHALL keep the order higher rarity, then higher level, then higher crit or block chance. A spare that does not raise Power SHALL NOT be suggested. When Power can't be worked out for the character (a unit or item the power data doesn't know, or no `unit-power` data), Suggestions SHALL fall back to the rarity, level and chance order.

#### Scenario: A lower chance item adds more Power

- **GIVEN** a character with several hits per attack wearing a crit item, and a spare crit item of the same rarity and level with a lower chance but more Power for that character
- **WHEN** the player opens Suggestions
- **THEN** the spare is suggested with the reason "Adds the most Power" and the Power it adds

#### Scenario: A higher rarity that lowers Power

- **GIVEN** a spare of higher rarity whose Power for the character is lower than the worn item's
- **WHEN** the player opens Suggestions
- **THEN** no swap is suggested for that slot

#### Scenario: Power unavailable

- **GIVEN** a character the power data doesn't know
- **WHEN** the player opens Suggestions
- **THEN** its slots follow rarity, then level, then chance, and rows show no Power gain

### Requirement: Suggestions explain crit choices

A suggestion for a Crit or Crit Booster slot on a character whose most-hit weapon lands two or more hits SHALL show the crits expected per attack before and after the swap, to two decimals, counting chained crits (each hit can only crit if the hit before it did). "How suggestions work" SHALL explain the Power ranking and say that block items do nothing against Psychic damage.

#### Scenario: Crits per attack

- **GIVEN** a 6-hit character swapping a 26% crit item for a 41% one
- **WHEN** the row is shown
- **THEN** it reads "Crits per 6-hit attack: 0.35 → 0.69"
