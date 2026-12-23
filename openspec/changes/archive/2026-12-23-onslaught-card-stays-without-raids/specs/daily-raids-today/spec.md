## MODIFIED Requirements

### Requirement: Today lists today's Onslaught runs

The Raids tab SHALL show an "Onslaught" card in the dashboard (see "Today lays out its sections as a dashboard"), listing one row per unit that today's plan spends Onslaught tokens on, with its expected runs and shards, in goal-priority order. The runs SHALL come from the same plan run as Today's raids, so tokens are shared across goals in priority order exactly as Plan > Schedule's day 1 shows them. The card header SHALL show the whole tokens to spend today: the sum of the rows' expected runs, rounded up. The Onslaught glance tile SHALL show the same whole-token total. When no goal needs an Onslaught run today, neither the card nor the tile SHALL be shown. Raids Filters SHALL NOT affect it. The card and the tile SHALL NOT depend on raids: they SHALL be shown whenever today has an Onslaught run, also when no goal needs a raid or every node the goals farm is raided out today.

Assumptions:

- One Onslaught run costs one token, and the plan spends at most the catalog's Onslaught runs per day.
- Expected runs are fractional because shard drops per run are an expectation, not a guarantee.

Worked example: goal g1 (priority 1, Bellator) is planned 1.2 runs for 6 expected shards and goal g2 (priority 2, Aleph-Null) 0.5 runs for 2 expected shards. The rows are Bellator "≈1.2 runs · 6 shards", then Aleph-Null "≈0.5 runs · 2 shards", and the header and the tile show 1.2 + 0.5 = 1.7, rounded up to 2 tokens.

#### Scenario: Runs are listed in goal priority

- **GIVEN** today's plan spends Onslaught tokens on two goals' units
- **WHEN** the user opens Raids
- **THEN** the Onslaught card lists the higher-priority goal's unit first, each row with its expected runs and shards

#### Scenario: Nothing to run

- **GIVEN** no goal needs an Onslaught run today
- **THEN** the Raids tab has no Onslaught card and no Onslaught tile

#### Scenario: Tour step

- **WHEN** the user runs the Today tour with the Onslaught card shown
- **THEN** a localized step explains the card, on desktop and mobile

#### Scenario: Only Onslaught is left to farm

- **GIVEN** the only in-scope goal is an Ascension goal whose only selected source is Onslaught
- **WHEN** the user opens Raids
- **THEN** the Onslaught card and tile show today's runs, and Today's plan says the active goals have no farmable campaign needs

#### Scenario: Every node is raided out today

- **GIVEN** one goal needs Onslaught runs, another needs raids, and every node the second farms has no attempts left today
- **WHEN** the user opens Raids
- **THEN** the Onslaught card and tile still show today's runs, and Today's plan says no raids are left for today
