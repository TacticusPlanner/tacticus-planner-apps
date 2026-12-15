## ADDED Requirements

### Requirement: A 1.45 event shows the payoff layout

The HRE tab SHALL show an event served with at least one chain in the payoff layout: header, payoff card, points
needed per tier, today card (running only) and My progress (running only, collapsed). An event with no chains SHALL
keep the mission tracker layout.

#### Scenario: Reszan's event

- **GIVEN** the running event is served with chains
- **THEN** the tab shows the payoff card and no mission tracker

### Requirement: The payoff counts every currency source

The payoff SHALL add milestone currency for the points, the free chains' currency (missions done while running, all
when planning), the Battle Pass daily currency per event day, the bracket's daily payouts, both leaderboard chests'
currency and the preset's paid currency, and show each source.

#### Scenario: Planning an upcoming event

- **GIVEN** an upcoming event and the Free preset
- **THEN** the card counts every free chain mission and no paid currency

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

### Requirement: Chain progress feeds the payoff

My progress SHALL show one stepper per free and premium chain (missions done, 0 to its length), saved per event in
the browser. The payoff SHALL count the currency of the missions done while running, and the today card SHALL name
each chain's next mission.

#### Scenario: Two missions done

- **WHEN** the player sets the damage chain to 2 missions done
- **THEN** the payoff counts those two missions' currency and the today card shows mission 3's tasks
