## ADDED Requirements

### Requirement: A running event lists the points per raid

A running event with served campaign scoring SHALL list raids with the most event points one raid pays the player: the
raids for the player's goals, or with "Ignore goals" every battle they can raid today. Each row SHALL show the battle's
skulls, points per raid and points per energy. The list SHALL follow the Dailies project, Filters, quick filters and
sort. It SHALL be left out when the scoring or the unit power data is missing.

#### Scenario: More rows

- **GIVEN** 27 raids to list
- **THEN** the first 10 show, and "Show next 10" adds ten more

#### Scenario: Before the start

- **WHEN** the event is upcoming
- **THEN** the page shows no raid list and no sort or "Ignore goals"

### Requirement: The points per raid can ignore the player's progress

By default the list SHALL hold only battles the player's campaign progress has reached, with the raids left today. An
"Ignore progress" chip SHALL list every campaign battle instead, reached or not, each with all its daily raids; an event
campaign SHALL count only while it runs. It SHALL turn "Ignore goals" on, and turning "Ignore goals" off SHALL turn it
off. The choice SHALL be kept in the page's address.

#### Scenario: A battle not reached yet

- **GIVEN** a player who has reached battle 30 of a campaign and used today's raids of battle 29
- **WHEN** they turn on "Ignore progress"
- **THEN** battles 29 and 31 are listed too, with all their daily raids

### Requirement: A raid's points follow the game's rule

A raid SHALL pay the served points per energy, per skull, per skull again for a Lightning Victory, and one point per enemy
power limit reached, with nothing taken off for defeated characters. A Lightning Victory SHALL count unless the player
marked it missed or the battle has none. The rule SHALL be readable under the list, closed by default.

#### Scenario: Adeptus Mechanicus Extremis, battle 9

- **GIVEN** 6 energy, 132,355 enemy power (4 limits reached), 2 skulls and an earlier Lightning Victory
- **THEN** a raid shows 26 points (18 + 2 + 2 + 4), and at 4 skulls it would show 30

#### Scenario: Lightning Victory marked missed

- **GIVEN** the same battle with its Lightning Victory marked missed
- **THEN** a raid shows 24 points

### Requirement: A battle's skulls follow the player's best team

A battle's skulls SHALL compare its enemy power with the power of the player's best team there: 1 skull under 50% of it, 2
from 50%, 3 from 85% and 4 from 120%. The best team SHALL be the strongest characters of the factions the battle allows,
as many as it has slots. No slots SHALL be reserved for the campaign's own characters, as 3 medals in a battle, which a
raid needs, lift that requirement. In a campaign event characters SHALL count at the battle's rarity cap, and its Standard
battles SHALL lend the campaign's characters at that cap.

#### Scenario: The campaign's own characters are weaker

- **GIVEN** a battle whose enemies are 40% of the player's strongest allies' power, but over 120% of a team with the
  campaign's own characters
- **THEN** it shows 1 skull

#### Scenario: A rarity cap

- **GIVEN** a campaign event battle capped at Epic, and a Legendary team ten times as strong as its enemies
- **WHEN** the same team at the Epic cap is only 1.3 times as strong
- **THEN** it shows 2 skulls (76%)

## MODIFIED Requirements

### Requirement: The payoff layout fits desktop and phone

The payoff card SHALL come first and show, in this order, the tier with the shards missing for the next one, the target,
the spend, rank and points, then the currency, crates and shards with the assumptions folded.

#### Scenario: Desktop

- **WHEN** the event is running on desktop
- **THEN** the payoff and Points needed are on the left, and Today, My progress and the points per raid on the right
- **WHEN** it isn't running
- **THEN** Points needed is on the right with the mission chains under it, and Get ready and Points you can earn are
  under the payoff

#### Scenario: Phone

- **WHEN** the event is shown on a phone
- **THEN** one column shows the payoff, Get ready or Today, the points per raid on a running event, Points needed, Points
  you can earn, then the mission chains or My progress
