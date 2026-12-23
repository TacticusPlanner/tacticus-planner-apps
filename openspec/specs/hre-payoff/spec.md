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
left while it runs, and the energy that is if every point came from campaign raids at 3 points per energy, with links to
the raids and Guild Raids. A target that needs no points, is already reached or can't be reached SHALL say so instead.
On an upcoming event a new target SHALL replace the planned points. A past event's list SHALL be read-only.

#### Scenario: 45,000 points before the start

- **GIVEN** an upcoming 14-day event and a tier that needs 45,000 points
- **WHEN** the player taps the tier
- **THEN** it shows 3,215 points a day for 14 days and about 1,070 energy a day, and the payoff counts 45,000 points

### Requirement: Get ready says what to save before the event

An upcoming event SHALL show a Get ready card from the start of the Tournament Arena that ends within two days before the
event, or from three days before without one; earlier, one line SHALL name the date it opens. The card SHALL show the
energy ready for day 1 (a full bar plus the picked daily refills from today until the start, or the energy the player says
they saved plus the refills from the day after they entered it) and its points at 3 per energy, each synced Arena and Guild Raid token bucket with how many can still be spent so
that it is full at the start, and what to hold back. A mode without tokens SHALL be left out.

Assumptions: refills default to the ad, 25 and 50 Blackstone; regeneration adds nothing, because it stops at the cap.

#### Scenario: Four days before

- **GIVEN** the event starts on December 27, the Tournament Arena started on December 23, and a 60 energy cap
- **WHEN** it is December 23 and the refills add 250 energy a day
- **THEN** the card shows about 1,060 energy on day 1 = 3,180 points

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
- **THEN** the payoff and Points needed are on the left, and Today and My progress on the right
- **WHEN** it isn't running
- **THEN** Points needed is on the right, and Get ready is under the payoff

#### Scenario: Phone

- **WHEN** the event is shown on a phone
- **THEN** one column shows the payoff, Get ready or Today, Points needed, then My progress
