## ADDED Requirements

### Requirement: The page estimates the points the player can earn

A running or upcoming event SHALL show about how many points a day brings when all its energy and tokens go into the
event: the regenerated energy plus the picked daily refills at about 4 points per energy, 9 Arena tokens at about 30 and 2
Guild Raid tokens at about 40. Before the start it SHALL add them up over the whole event, plus the energy ready for day

1. While the event runs it SHALL add them to the points entered, over the time since that entry with parts of a day
   counted as parts. It SHALL show the tier that total reaches at the picked rank and spend. A running event without points
   entered SHALL show only the points still to earn, with the saved energy on day 1, and ask for the points. The refills
   SHALL be the ones picked in Get ready. An upcoming event SHALL offer to plan with the total. The game's own point rules
   SHALL be readable in the card, closed by default. The numbers SHALL be worded as estimates.

#### Scenario: Four days before a 14-day event

- **GIVEN** 288 regenerated energy, 250 from refills and 1,147 energy ready for day 1
- **THEN** a day shows 2,152 points from raids, 270 from Arena and 80 from Guild Raids, and the total is about 39,600

#### Scenario: Points entered five days ago

- **GIVEN** 12,500 points entered on day 5 of a 14-day event and 2,502 points a day
- **WHEN** the player opens the page on day 10
- **THEN** the total counts the 9 days since the entry, about 35,000, and says from when it counts

#### Scenario: Plan with the estimate

- **WHEN** the player presses "Plan with these points" on an upcoming event
- **THEN** the planned points become the estimate, and a message offers Undo

### Requirement: The mission chains show what they are worth before the start

An upcoming event SHALL list every mission chain with its number of missions, its currency, and the shards it adds at the
planned points, rank and spend, and SHALL open to each mission's tasks and currency. The card SHALL show the tier and
shards the plan reaches with the chains and without any. A pass chain the spend doesn't buy SHALL say that it needs the
event pass and show what it would add. A chain that starts with unlocking the hero SHALL say so while the plan doesn't
reach the unlock. A chain whose currency doesn't open one more crate SHALL say so instead of a number.

#### Scenario: Free, outside the top 25,000, 60,000 points

- **WHEN** the player plans 60,000 points for event 47
- **THEN** the chains lift the hero from Rare, 1 red star (391 shards) to Epic, 1 red star (493 shards)
- **AND** Path of Conquest shows 10 missions, 925 currency and 69 shards

## MODIFIED Requirements

### Requirement: The target tier says what it takes a day

Tapping a tier in Points needed SHALL make it the event's target, saved per event, and tapping it again SHALL clear it.
The target SHALL show the points a day it still takes, spread over the whole event before the start and over the days
left while it runs, and compare the points still needed with the points the player can earn from now on: within reach, or
how many are missing. It SHALL link to the raids and Guild Raids. A target that needs no points, is already reached or can't be reached SHALL say so instead.
On an upcoming event a new target SHALL replace the planned points. A past event's list SHALL be read-only.

#### Scenario: 45,000 points before the start

- **GIVEN** an upcoming 14-day event and a tier that needs 45,000 points
- **WHEN** the player taps the tier
- **THEN** it shows 3,215 points a day for 14 days, and the payoff counts 45,000 points

#### Scenario: More than the player can earn

- **GIVEN** a target that needs 60,000 points and an estimate of 39,600
- **THEN** it says that the player can earn about 39,600 and is 20,400 short

### Requirement: Get ready says what to save before the event

An upcoming event SHALL show a Get ready card from the start of the Tournament Arena that ends within two days before the
event, or from three days before without one; earlier, one line SHALL name the date it opens. The card SHALL show the
energy ready for day 1 (a full bar plus the picked daily refills from today until the start, or the energy the player says
they saved plus the refills from the day after they entered it) and its points at about 4 per energy, each synced Arena and Guild Raid token bucket with how many can still be spent so
that it is full at the start, and what to hold back. A mode without tokens SHALL be left out.

A full bar SHALL be the energy cap at the player's synced Power Level. When the level isn't synced or the cap isn't
served, the card SHALL count the cap at Power Level 1 and advise on refills without naming a cap.

Assumptions: refills default to the ad, 25 and 50 Blackstone; regeneration adds nothing, because it stops at the cap.

#### Scenario: Four days before

- **GIVEN** the event starts on December 27, the Tournament Arena started on December 23, and a 60 energy cap
- **WHEN** it is December 23 and the refills add 250 energy a day
- **THEN** the card shows about 1,060 energy on day 1 = 4,240 points

#### Scenario: Power Level 62

- **GIVEN** a synced Power Level of 62, whose cap is 147
- **THEN** a full bar is 147 energy, and the advice says that energy stops regenerating there

#### Scenario: Nothing synced

- **GIVEN** no synced tokens
- **THEN** the card shows the energy and what to hold back, and asks for a sync instead of token rows

### Requirement: The payoff layout fits desktop and phone

The payoff card SHALL come first and show, in this order, the tier with the shards missing for the next one, the target,
the spend, rank and points, then the currency, crates and shards with the assumptions folded.

#### Scenario: Desktop

- **WHEN** the event is running on desktop
- **THEN** the payoff and Points needed are on the left, and Today and My progress on the right
- **WHEN** it isn't running
- **THEN** Points needed is on the right with the mission chains under it, and Get ready and Points you can earn are
  under the payoff

#### Scenario: Phone

- **WHEN** the event is shown on a phone
- **THEN** one column shows the payoff, Get ready or Today, Points needed, Points you can earn, then the mission
  chains or My progress
