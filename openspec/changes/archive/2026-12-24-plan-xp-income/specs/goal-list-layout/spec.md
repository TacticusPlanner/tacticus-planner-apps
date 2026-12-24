## MODIFIED Requirements

### Requirement: Goals list hints use design-system tooltips

Every hint in the Goals list (a material, resource or XP-book chip's name and count, the "+N" materials chip, a truncated note, the Projects cell, the Done by date) SHALL be a design-system tooltip on a focusable control named by the same text, never a native `title`: keyboard users reach it by Tab, and on a touch screen a tap opens it as a popover. A material chip's hint SHALL lead with its name and owned/needed count, then one line per goal ranked ahead that holds some of it. The Done by date's hint SHALL be the same day written out with its weekday and year, followed by the day the materials are ready and the day the XP books are, when XP counts toward the date (`plan-xp-income`). A date set by the XP SHALL show an XP book in place of the calendar.

#### Scenario: A material chip's hint by keyboard

- **GIVEN** a goal row with an upgrade material that goal #2 holds some of
- **WHEN** the user tabs to the material chip
- **THEN** a tooltip shows the material's name and count, then the line naming goal #2

#### Scenario: A hint on a phone

- **GIVEN** a goal card on a touch screen
- **WHEN** the user taps a resource chip
- **THEN** a popover shows the chip's name and quantity

#### Scenario: A date the XP sets

- **GIVEN** a Rank goal whose materials are ready on Jan 5 and whose XP books are ready on Jan 20
- **WHEN** the user hovers its date
- **THEN** the date reads Jan 20 with an XP book beside it, and the tooltip lists both days
