## REMOVED Requirements

### Requirement: Day cards have a fixed height with a scrolling grid

**Reason**: Players scrolled twice (the page, then each long day). Replaced by "Day cards grow to show their whole grid".

**Migration**: None. Cards still mount their grids lazily.

## ADDED Requirements

### Requirement: Day cards grow to show their whole grid

Each day card SHALL be at least as tall as the viewport below the strip's top edge (with a readable floor) and SHALL grow to show its whole material grid, with no vertical scroll inside the card; the page SHALL scroll instead. Each card SHALL keep its own height; a long day SHALL NOT stretch the other cards. Day cards SHALL always show their material grid; there SHALL be no control to collapse it.

#### Scenario: Long day grows instead of scrolling inside its card

- **GIVEN** Day N has more material cells than fit in the viewport below the strip
- **WHEN** Raids Plan renders
- **THEN** Day N's card shows every cell without a scroll inside the card, and the page scrolls to reach the bottom of it

#### Scenario: Short plan still fills the screen

- **GIVEN** every revealed day has only a few cells
- **WHEN** Raids Plan renders
- **THEN** every day card reaches down to the bottom of the viewport, as before

#### Scenario: A long day doesn't stretch its neighbours

- **GIVEN** Day 2 has more cells than fit in the viewport and Day 1 and Day 3 have only a few
- **WHEN** Raids Plan renders
- **THEN** Day 2's card is taller than the viewport, and Day 1 and Day 3 keep the viewport-fill height

#### Scenario: Grids mount as cards approach the viewport

- **GIVEN** all days are revealed and most are off-screen in the strip
- **WHEN** Raids Plan renders
- **THEN** every day card's header renders immediately, and a card's grid renders no later than when the card scrolls within about one card width of the visible area, after which it stays rendered
