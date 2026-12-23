## REMOVED Requirements

### Requirement: Offers are grouped by event

**Reason**: Which sections are open now depends on when the event runs.
**Migration**: See "Offers are shown in sections by when their event runs".

### Requirement: Event sections are ordered by kind of event

**Reason**: The kind of event says less than whether it can be bought now.
**Migration**: See "Offers are shown in sections by when their event runs".

### Requirement: An event section summarises its offers

**Reason**: Replaced with a summary that also says the calendar's day.
**Migration**: See "An event group summarises its offers and today".

### Requirement: An event shows whether it has ended

**Reason**: More events have a date.
**Migration**: See "Events are dated from the calendar, the event shops and their ids".

## ADDED Requirements

### Requirement: Offers are shown in sections by when their event runs

The page SHALL group the filtered offers by the event that sells them, or by category when no event does, and SHALL show the groups in these sections, leaving empty ones out: On now, Coming up, Not tied to an event, No date yet, Past events. Groups in On now SHALL start open and be ordered by their best offer for the chosen sort; Coming up SHALL be ordered by start, Past events by end, latest first. The last three sections SHALL start folded, unless a search or filter leaves three or fewer groups, which SHALL all start open. What the player opened or closed SHALL stay so when the sort or the prices change.

#### Scenario: A running and an ended event

- **WHEN** battle pass 44 runs today and battle pass 43 ended on Dec 20
- **THEN** battle pass 44 is open under On now and battle pass 43 is under the folded Past events

#### Scenario: Changing the sort

- **WHEN** the player opens a group and then changes Sort or Prices
- **THEN** the group is still open

### Requirement: Today's free gifts come first

While an event sells offers day by day, On now SHALL start with the free offers of today under "Free today". The event's group SHALL show today's offers and those of the whole event, and SHALL fold the other days' offers behind one button.

#### Scenario: Advent calendar

- **WHEN** a player opens the page on Dec 22
- **THEN** the free gift of Advent day 22 is under Free today, and the Advent group shows the paid offers of day 22 and a button for the other days

### Requirement: An event group summarises its offers and today

A group SHALL be titled with its event's or category's name and icon and SHALL summarise when the event ends, started or ended (when known), the calendar's day today, its number of offers and its best value for money among offers bought with money or Blackstone.

#### Scenario: Event currency chests do not count

- **WHEN** an event's best multiple is a chest bought with event currency
- **THEN** the summary's "up to" figure is that of the best offer bought with money or Blackstone

### Requirement: Events are dated from the calendar, the event shops and their ids

A battle pass, Quest event, Hero Release Event or Legendary Event SHALL be dated from the events calendar by its featured hero, a home screen event by its definition and variant, and a season by its event shop or Survival event, else by the month in its id. One numbered below an event the calendar dates SHALL be shown as ended. An Advent calendar SHALL run Dec 1–24. A campaign event SHALL be shown as running only when the player's synced game says so. An event with no date SHALL be listed under No date yet.

#### Scenario: Holidays from the event shop

- **WHEN** the event shops date Holidays 2026 from Dec 25 and today is Dec 22
- **THEN** its group is under Coming up and says "Starts Dec 25"

#### Scenario: Battle pass the calendar no longer lists

- **WHEN** the events calendar dates battle passes 43 and 44 but not 42
- **THEN** battle pass 42's group says "Ended" under Past events

### Requirement: An offer's sizes are one deal

Offers that differ only in the size the game shows (the `LD`, `MD`, `HD`, `SHD` and tier parts of their ids) SHALL be one row with every price, the range of each reward's amount and the text that the game shows the player one of these sizes. The details SHALL have a Size select whose choice sets the price, value and rewards shown. The page SHALL say that the game picks which offers and sizes each player sees.

#### Scenario: Four sizes

- **WHEN** a deal is sold at $3.99, $7.99, $15.99 and $23.99
- **THEN** it is one row priced "$3.99–$23.99" that lists the four prices, and its details show one size at a time

### Requirement: An offer has a verdict

A row and the details SHALL show an offer's multiple with one decimal and a verdict judged by that figure: Great from 2.0×, Fair from 1.0×, Poor below. When some rewards have no price the multiple SHALL read "at least", with a verdict only when it is Great. When no reward has a price the offer SHALL read "Not valued", with no multiple, worth or days of energy.

#### Scenario: Rounded to 2.0

- **WHEN** an offer is worth 1.97 times its price
- **THEN** it reads "2.0×" and Great

#### Scenario: Nothing priced

- **WHEN** a Legendary Event pass pays only rewards with no price
- **THEN** its row says "Not valued"

### Requirement: Every reward has a name

The page SHALL name every reward type of the offers dataset in the player's language and SHALL never show a raw type.

#### Scenario: A type with no name

- **WHEN** the tests meet a reward type of their dataset sample with no name
- **THEN** they fail

### Requirement: Offers link to units and events and back

An offer's details SHALL link to the Library page of the units it pays (when there are at most two) and to the planner's page for its event when the player can open it. Character, MoW, Hero Release Event, Quest and Legendary Event pages SHALL link to the offers filtered for that unit or kind of event.

#### Scenario: From a hero to its offers

- **WHEN** a player presses See offers on Baldr's Library page
- **THEN** the Offers page opens with the Unit filter set to Baldr
