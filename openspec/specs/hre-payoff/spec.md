# hre-payoff Specification

## Purpose

Where a 1.45 Hero Release Event (mission chains, crates with fixed shards) ends for the featured hero at the player's points, rank and spend, the points each tier needs, and the next steps of a running event.

## Requirements

### Requirement: A 1.45 event shows the payoff layout

The HRE tab SHALL show an event served with at least one chain in the payoff layout: header, payoff card, points
needed per tier, today card (running only) and My progress (running only, collapsed). An event served with the
supported older missions SHALL keep the mission tracker layout.

#### Scenario: Reszan's event

- **GIVEN** the running event is served with chains
- **THEN** the tab shows the payoff card and no mission tracker

### Requirement: An event without chains or missions waits for them

An event served with neither missions nor chains (a 1.45 event before the API serves its chains) SHALL show the
missions-pending notice. A catalog row cached before chains were served SHALL count as having no chains.

#### Scenario: A 1.45 event before its chains are served

- **GIVEN** the event is served with neither missions nor chains
- **THEN** the tab shows the missions-pending notice and no payoff card

### Requirement: The payoff counts every currency source

The payoff SHALL add milestone currency for the end-of-event points, every free chain mission's currency, the Battle Pass
daily currency per event day, the bracket's daily payouts, both leaderboard chests' currency and the preset's paid
currency, and show each source. Bonus Delivery SHALL count 5 currency per payout, only for the payouts of missions the
preset unlocks. A chain that starts with unlocking the featured hero SHALL count only when the event reaches the unlock
without it. In the event's last two days and after it, once the player tracks any mission, chains SHALL count only the
missions marked done, and the card SHALL say so.

#### Scenario: Planning an upcoming event

- **GIVEN** an upcoming event and the Free preset
- **THEN** the card counts every free chain mission and no paid currency

#### Scenario: The hero's chain before the unlock

- **GIVEN** made-up rules where 100 points end two shards short of the unlock and the hero's chain pays 200 currency
- **THEN** the payoff at 100 points leaves those 200 out and shows the hero as not unlocked

#### Scenario: The last day

- **GIVEN** the event ends in 12 hours and 1 of a chain's 2 missions (50 currency each) is marked done
- **THEN** the chain counts 50 currency

### Requirement: Planned points stay apart from points earned

Before the event starts the points field SHALL hold the points the player plans to end with; without any, the target
tier's points SHALL count. While it runs the field SHALL hold the points earned so far, stretched to the whole event at
the pace they had when they were entered, with their age once they are a day old. Points entered on the first two days
SHALL NOT set a pace: the plan or the points themselves count, whichever is more. Until points are entered the payoff
SHALL use the plan unprojected. A past event SHALL end at the last points entered, else the plan (the points planned, or
what the target tier needed), and its missions done, crates and currency SHALL stay editable.

#### Scenario: A plan saved before the start

- **GIVEN** the player planned 9,000 points before the event started
- **WHEN** the event runs on day 1 and no points are entered
- **THEN** the payoff uses 9,000 points and shows no projection

#### Scenario: Points entered days ago

- **GIVEN** 12,000 points entered on day 4 of a 14-day event
- **WHEN** the player returns on day 9
- **THEN** the payoff still counts 12,000 / 4 × 14 = 42,000 points and says they were entered 5 days ago

#### Scenario: Points entered on day 1

- **GIVEN** 5,000 points entered on day 1 and no plan
- **THEN** the payoff counts 5,000 points and asks for an update from day 3

### Requirement: The payoff turns currency into a tier

The payoff SHALL open crates in shop order while the currency covers the next one, add the crates' shards and the
leaderboard chests' shards, and show the highest tier those shards reach with the shards missing for the next. When at
most 25 are missing before the event ends, it SHALL name the Oh So Close offer with its Blackstone price.

#### Scenario: Free, top 1,000, 50,000 points

- **GIVEN** made-up rules where the sources add up to the cost of 23 crates
- **THEN** the card shows 23 crates opened and the tier their shards plus the chest shards reach

#### Scenario: 18 shards short

- **GIVEN** an ascension price of 100 plus 100 per shard and 18 shards missing for the next tier
- **THEN** the card says Oh So Close covers it for 1,900 Blackstone

### Requirement: Presets and brackets are picked, not typed

The card SHALL offer the presets Free, Light and Heavy and the brackets Top 1, Top 100, Top 1,000, Top 10,000, Top 25,000
and Outside, remembered per browser. Light SHALL add the week 1 premium pass and Bonus Delivery; Heavy SHALL add both
weeks' passes, deliveries and the largest currency bundle each week. A paid preset SHALL show the sum of the event's own
offer prices, with the Premium Battle Pass named apart, or only what it holds when a price is missing.

#### Scenario: Changing the bracket

- **WHEN** the player picks Top 100
- **THEN** the daily payout and chest lines use the top 100 bracket and the pick survives a reload

#### Scenario: Event 47's prices

- **GIVEN** each week sells the pass at $15.99, Bonus Delivery at $9.99 and the largest bundle at $49.99
- **THEN** Light shows $25.98 and Heavy $151.94 plus the Premium Battle Pass

### Requirement: Points needed per tier

The tab SHALL list, for each tier from unlock to Legendary blue star, the fewest end-of-event points whose payoff
reaches it under the chosen preset and bracket, or "Not reachable" when even the last milestone falls short.

#### Scenario: A tier out of reach

- **GIVEN** made-up rules whose crates hold fewer shards than blue star needs and no chest shards
- **THEN** blue star reads "Not reachable"

### Requirement: Chain progress is saved per event

My progress SHALL show one stepper per playable chain (missions done, 0 to its length), a crates-opened stepper and an
optional currency held, saved per event in the browser. The payoff SHALL NOT depend on them before the event's last two
days: it projects the end of the event, where the free chains count in full.

#### Scenario: One mission done

- **WHEN** the player sets free chain 1 to 1 mission done early in the event
- **THEN** the step survives a reload and the payoff is unchanged

### Requirement: The today card names the next steps

The today card SHALL name each playable chain's next mission with its tasks and currency, and the next crate with its
cost, its shards and, when the currency held is known, the currency still missing. "Mark done" and "Mark opened" SHALL
move to the next step, add or take the currency held when it is tracked, and offer Undo. A premium chain is playable once
the picked preset buys it and its week has started.

#### Scenario: The next mission after one done

- **GIVEN** free chain 1 has 1 mission done
- **THEN** the today card shows mission 2's tasks

#### Scenario: Undo

- **WHEN** the player marks a mission done and presses Undo
- **THEN** the chain and the currency held are as before, also when Undo is pressed on another page

#### Scenario: Undo out of order

- **GIVEN** 100 currency held, a mission that added 30 and a crate that then took 120
- **WHEN** the player undoes the mission, then the crate
- **THEN** 100 currency is held again

#### Scenario: Week 2 chain in week 1

- **GIVEN** the Heavy preset on day 3
- **THEN** the week 1 premium chain shows and the week 2 one doesn't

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

### Requirement: The payoff leads to offers and a goal

The payoff card SHALL link to the event's offers in the Library when the event has an offer number. After the event it
SHALL offer "Create goal" for the hero from the synced roster, else from where the event ended: Unlock when they are
locked, else Ascension to the next tier.

#### Scenario: The event ended before the unlock

- **GIVEN** no synced roster and a past event whose payoff doesn't reach the unlock
- **WHEN** the player presses "Create goal"
- **THEN** the goal form opens on Unlock for the hero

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

### Requirement: The page shows the points of a Guild Raid battle

Until the event ends, the page SHALL list the event points one Guild Raid battle pays on a boss of the picked rarity, one
row per damage range at the player's Power Level. It SHALL start on the rarity of the guild's current boss and say so, or on
Legendary while that boss isn't known. It SHALL name that Power Level. The list SHALL be left out while the Power Level
isn't synced or the points or the damage limits aren't served.

#### Scenario: The guild is on an Epic boss

- **GIVEN** a running Guild Raid season in which the player's guild fights an Epic boss
- **WHEN** the player opens the page
- **THEN** the Epic boss rarity is picked and marked as the guild's current boss

#### Scenario: Power Level 63, an Epic boss

- **WHEN** a player at Power Level 63 opens a running event and picks the Epic boss rarity
- **THEN** the list shows 3 points for no damage, 10 for 1 to 51,999, 18 for 52,000 to 173,332, 28 for 173,333 to 346,666,
  38 for 346,667 to 519,999 and 50 for 520,000 or more

#### Scenario: Past event

- **WHEN** the event has ended
- **THEN** the page doesn't show the points per Guild Raid battle

### Requirement: A running event lists battles to play by hand for 4 skulls

Under the points per raid, a running event SHALL offer a closed "4 skulls by hand" list. It SHALL hold the battles of
today's list that the player has won with 3 medals, that raid at fewer than 4 skulls, and for which their roster has a team
that keeps 4 skulls (team power at most the enemy power divided by 1.2) with at least a 50% estimated chance to win. The
list SHALL go from the safest battle down, chances within a few percent counting as equal, then by the points added to a
raid.

#### Scenario: A raid at 1 skull

- **GIVEN** a battle with 164,164 enemy power that raids at 1 skull
- **WHEN** the player's best allied team within 136,803 power has a 69% chance
- **THEN** the battle is listed with that team, its power and the 136,803 limit, about 69% to win, and its points beside a
  raid's

#### Scenario: Not won yet

- **GIVEN** a battle without 3 medals, where the campaign's own characters must be deployed
- **THEN** it isn't listed

### Requirement: A team by hand is the best one its power limit allows

The team SHALL come from the player's own characters of the factions the battle allows, up to its slots and at its rarity
cap, and SHALL have the highest estimated strength within the power limit. The chance SHALL be the Legendary Event clear
estimate, and the list SHALL say that it wasn't measured on campaign battles. The points SHALL be those of a Lightning
Victory, where the battle has one, with nobody lost, and the list SHALL say what a defeated character and a missed
Lightning Victory cost.

#### Scenario: Few teams fit

- **WHEN** no battle has such a team
- **THEN** the opened list says so

### Requirement: A battle by hand offers other teams

Each listed battle SHALL open a dialog with up to three random teams from the same characters, slots and power limit, each
with its characters' power, its total power and its estimated chance to win. Rerolling SHALL draw new teams, avoiding the
ones on screen where others exist. Teams with at least a 50% chance SHALL come first; without one, the dialog SHALL show
the closest teams and say that they are below it.

#### Scenario: Reroll

- **GIVEN** three teams on screen and others that fit
- **WHEN** the player rerolls
- **THEN** teams that weren't on screen replace them

### Requirement: Locks and filters shape the teams by hand

In the other teams of a battle, the player SHALL be able to lock characters, from a team or from a picker, so that every
rolled team holds them, and to filter who fills the other slots by the team picker's filters (trait, damage type, faction,
rank and the rest). Locks and filters SHALL last until the dialog closes.

#### Scenario: One strong character and weak ones

- **GIVEN** a locked character that takes most of the power limit
- **WHEN** the player rerolls
- **THEN** every team holds that character, and the other slots go to characters that fit the power left

#### Scenario: Locked characters are too strong

- **WHEN** the locked characters alone have more power than the limit
- **THEN** the dialog shows no team and says that they are over the limit for 4 skulls

#### Scenario: Filter by trait

- **WHEN** the player picks a trait
- **THEN** new teams fill every slot that isn't locked with characters that have it
