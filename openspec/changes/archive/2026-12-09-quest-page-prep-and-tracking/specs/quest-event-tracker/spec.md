## MODIFIED Requirements

### Requirement: A picker browses every quest in the catalog

The tab SHALL offer a quest picker listing every `quest-events` record by its featured hero's portrait and localized name, in calendar order: each hero's running run, else its nearest upcoming run, else its latest past run, by start date, with that run's dates, and a "Live" mark on the running quest and a "Next" mark on the first upcoming one when it starts within the 120 days the tab looks ahead for its preview, so the picker never marks a run "Next" while the tab says none is announced. Heroes without a calendar run SHALL come last. The picker SHALL default to the selected occurrence's hero. Picking another hero SHALL show that quest's battles and battle details read-only: no countdown, no tracking section, and an "Open the current quest" action; the readiness card and prep list still show. The browsed hero SHALL be held in the URL (`?hero=`), so reload, Back and shared links keep it; an id the catalog does not have SHALL be ignored.

#### Scenario: Browse Cyrus during Nubari

- **GIVEN** Nubari is running
- **WHEN** the player picks Cyrus
- **THEN** Cyrus's 17 battles show without the tracking section, the URL holds `?hero=` Cyrus's id, and "Open the current quest" returns to Nubari

### Requirement: The header names the featured hero and the lineup rules

The header SHALL show the featured hero's portrait and localized name, whether the player owns them and their current shards (from synced player data), the allowed factions and the enemy factions as two shared allowed-factions chips side by side in one row (each with its word, "Allowed" and "Enemies", on a phone too, and every faction named in its hint), the event window and the countdown. An info hint beside the name ("Lineup rule"; tooltip on hover, popover on tap) SHALL state that the featured hero must be deployed in every battle and plays at the tier's rarity cap with +20% health, armour and damage. Under the shards, a payoff row SHALL say the most shards the quest pays the hero and where they take them, without and with the Quest Bundle ("This quest: up to 17 shards → <result> · 119 with the Quest Bundle → <result>"), the result being "unlocks", "N short of unlocking", "reaches <last step covered>" or "not enough for the next star" (spec: quest-event-rewards walk), and only the shard counts without synced data. An info hint SHALL break it down: 1 shard per battle's first medal, 2 more per medal with the bundle, the shards held, the unlock cost or the steps covered, and that orbs are not counted. An unresolved hero id SHALL show the raw id with no portrait.

#### Scenario: Nubari not owned

- **GIVEN** the player does not own `astarEradicator` and has 12 of its shards
- **THEN** the header shows Nubari, "Not owned · 12 shards", allowed factions Adeptus Astartes, Ultramarines, Sisterhood and Blood Angels, and enemy faction Black Legion

#### Scenario: Payoff without synced data

- **GIVEN** no synced player data
- **THEN** the payoff row says "This quest: up to 17 shards · 119 with the Quest Bundle"

### Requirement: The player records the best attempt per battle

For a running occurrence, or one in its claim window, the tracking section's score table SHALL take the player's best attempt at each battle, one compact row per battle (number with its tier icon, which opens the battle, then the inputs and its points / maximum); the battle detail SHALL NOT have score inputs:

- **medals**: 0, 1, 2 or 3;
- **Lightning Victory**: points from 0 to 100, typed (the game awards 1 to 100 by HP left);
- one tick per objective, each worth its served `score`.

With 0 medals the battle counts as not won: the Lightning Victory entry and the objective ticks SHALL be disabled and SHALL count 0, and stay stored. A battle's **points** SHALL be 100 × medals + the Lightning Victory points + the ticked objective scores. Its **maximum** SHALL be 300 + 100 + the sum of its objective scores. In a preview the table SHALL NOT show; the tracking section SHALL say "Scores open when the quest starts: {start}".

Assumptions:

- A won battle earns at least 1 medal.
- Only the best attempt counts in the game, so the player enters that one.

#### Scenario: Nubari battle 1

- **GIVEN** battle 1 has `NoDamageTakenByAnyHero` and `UseNoSummons`, each worth 100
- **WHEN** the player sets 3 medals, Lightning Victory 100 and ticks `UseNoSummons` only
- **THEN** the battle shows "500 / 600"

#### Scenario: Partial Lightning Victory

- **GIVEN** Nubari battle 8 (Rare 2, one objective)
- **WHEN** the player sets 3 medals, Lightning Victory 99 and ticks the objective
- **THEN** the battle shows "499 / 500", as the game does

#### Scenario: Not won

- **GIVEN** battle 1 at 500 as above
- **WHEN** the player sets 0 medals
- **THEN** the battle shows "0 / 600", the Lightning Victory entry and ticks are disabled, and setting 3 medals again restores 500

#### Scenario: Preview

- **GIVEN** Kîmm's quest is a preview
- **THEN** no score table shows, and the tracking section says when scores open

### Requirement: The summary shows points, crates and where points are left

The tracking section SHALL show a summary with:

- the **total**: the sum of battle points, against the quest's maximum (8,800 for every current quest);
- **crates opened**: the number of `quest-crates` records whose `points` the total reaches, out of 17, the points to the next crate (none when all 17 are open), and that crate's rewards as icons with amounts;
- **points left**: the battles below their maximum, sorted by points left descending, then by number, each with its points left. Selecting one selects that battle. A preview SHALL NOT show this list.

On a phone the summary SHALL drop its visible title. A preview SHALL NOT show the summary. When `quest-crates` is loading or failed, the crate line SHALL show a dash and the rest SHALL still render.

#### Scenario: Next crate

- **GIVEN** crate 5 needs 2,000 and crate 6 needs 2,500, and the total is 2,300
- **THEN** the summary shows "2,300 / 8,800", "5 of 17 crates", "200 points to crate 6" and crate 6's rewards

#### Scenario: Everything perfect

- **GIVEN** every battle is at its maximum
- **THEN** the summary shows "8,800 / 8,800", "17 of 17 crates", and no points-left list

### Requirement: Desktop and mobile layouts

Both layouts SHALL read header, upcoming quests, readiness, prep list, goal drops, battles, rewards, then the tracking section. On desktop (768px and up) the header and upcoming strip SHALL sit above two columns: readiness to rewards on the left, and the selected battle's detail on the right, with battle 1 selected by default (or the first battle in the points-left list once any score is entered). The right column SHALL stay in view (sticky under the top bar) and scroll on its own, so picking any battle shows its detail; the tracking section SHALL run full width under both columns, and a battle picked there or from its points-left list SHALL scroll the detail column into view. On mobile the page SHALL be one column, with every tier's battles shown; selecting a battle SHALL open it full screen, titled "Battle N · Tier" with its node frame, with the detail in the body and Previous / Next with "N of 17" in the footer. Opening another battle, in the full-screen view or the desktop column, SHALL show it from its top, not at the previous battle's scroll position.

#### Scenario: Desktop low battle

- **GIVEN** a 1440px viewport scrolled to battle 16
- **WHEN** the player picks battle 16
- **THEN** battle 16's detail is in view

#### Scenario: Mobile score entry

- **GIVEN** a 420px viewport
- **WHEN** the player taps battle 4
- **THEN** a full-screen view opens titled "Battle 4 · Uncommon" with battle 4's detail and no score inputs, and Next opens battle 5

### Requirement: Quest tab copy and tour

All Quest tab copy SHALL be localized in en, de, es and fr in a new `quest` namespace. The tab SHALL have a tour (`quest-page.tutorial.tsx`, registered through `useTourPageSteps`) with steps for the header, the readiness card, the prep list (when it shows), the battles, the battle detail, the rewards and the tracking section (not for a browsed quest), with mobile steps in the page's order and the battles step pointing at the first tier.

#### Scenario: Tour on mobile

- **WHEN** the tour runs at 420px
- **THEN** every step targets a rendered element

## ADDED Requirements

### Requirement: An upcoming quests strip opens the next quests

Under the header the tab SHALL show "Upcoming quests": the running run and the next three from the calendar, each a card with the featured hero's portrait and name, the run's dates and a Live or Next mark; the shown quest's card SHALL be marked current. Tapping a card SHALL open that quest as the picker does. Past runs SHALL be left out, and the strip SHALL hide when the calendar has no running or upcoming run.

#### Scenario: Open the next quest

- **GIVEN** Nubari is running and Kîmm is next
- **WHEN** the player taps Kîmm's card
- **THEN** Kîmm's quest opens read-only

### Requirement: Manual tracking comes last, with a not-synced notice

The tab SHALL put all manual tracking in a "Track your progress" section at the end of the page, saying it is optional: while the quest runs a notice SHALL say quest progress is not synced from Tacticus, dismissable once per device (`tp.dismissed.questApiNotice`); then the summary, the attempts card, the Quest Bundle toggle and the score table. A browsed quest SHALL have no tracking section; a preview SHALL show the attempts and when scores open.

#### Scenario: Live quest

- **GIVEN** Nubari is running
- **THEN** the tracking section comes after the battle list with the notice, and dismissing the notice hides it on later visits
