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

The payoff SHALL add milestone currency for the end-of-event points, every free chain mission's currency, the Battle Pass daily currency per event day, the bracket's daily payouts, both leaderboard chests'
currency and the preset's paid currency, and show each source. Bonus Delivery SHALL count only the payouts of
missions the preset unlocks.

#### Scenario: Planning an upcoming event

- **GIVEN** an upcoming event and the Free preset
- **THEN** the card counts every free chain mission and no paid currency

### Requirement: Planned points stay apart from points earned

Before the event starts the points field SHALL hold the points the player plans to end with. While it runs the field
SHALL hold the points earned so far, stretched to the whole event at the current pace; until those are entered the
payoff SHALL use the planned points unprojected. A past event SHALL end at the last points entered, else the plan.

#### Scenario: A plan saved before the start

- **GIVEN** the player planned 9,000 points before the event started
- **WHEN** the event runs on day 1 and no points are entered
- **THEN** the payoff uses 9,000 points and shows no projection

### Requirement: The payoff turns currency into a tier

The payoff SHALL open crates in shop order while the currency covers the next one, add the crates' shards and the
leaderboard chests' shards, and show the highest tier those shards reach.

#### Scenario: Free, top 1,000, 50,000 points

- **GIVEN** made-up rules where the sources add up to the cost of 23 crates
- **THEN** the card shows 23 crates opened and the tier their shards plus the chest shards reach

### Requirement: Presets and brackets are picked, not typed

The card SHALL offer the presets Free, Light and Heavy and the brackets Top 1, Top 100, Top 1,000, Top 10,000,
Top 25,000 and Outside, remembered per browser. Light SHALL add the week 1 premium pass and Bonus Delivery; Heavy
SHALL add both weeks' passes, deliveries and the largest currency bundle each week.

#### Scenario: Changing the bracket

- **WHEN** the player picks Top 100
- **THEN** the daily payout and chest lines use the top 100 bracket and the pick survives a reload

### Requirement: Points needed per tier

The tab SHALL list, for each tier from unlock to Legendary blue star, the fewest end-of-event points whose payoff
reaches it under the chosen preset and bracket, or "Not reachable" when even the last milestone falls short.

#### Scenario: A tier out of reach

- **GIVEN** made-up rules whose crates hold fewer shards than blue star needs and no chest shards
- **THEN** blue star reads "Not reachable"

### Requirement: Chain progress is saved per event

My progress SHALL show one stepper per free and premium chain (missions done, 0 to its length), a crates-opened
stepper and an optional currency held, saved per event in the browser. The payoff SHALL NOT depend on them: it
projects the end of the event, where the free chains count in full.

#### Scenario: One mission done

- **WHEN** the player sets free chain 1 to 1 mission done
- **THEN** the step survives a reload and the payoff is unchanged

### Requirement: The today card names the next steps

The today card SHALL name each chain's next mission with its tasks and currency (a premium chain the preset doesn't
buy says it needs the event pass), and the next crate with its cost, its shards and, when the currency held is known,
the currency still missing.

#### Scenario: The next mission after one done

- **GIVEN** free chain 1 has 1 mission done
- **THEN** the today card shows mission 2's tasks
