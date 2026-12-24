# plan-xp-income Specification

## Purpose

Defines how a plan counts XP: the income a player sets or works out in Planning Settings, how it dates the XP books that goals still need, and the goals whose XP the player farms by hand. The level a goal needs, and how owned books are shared, stay in `rank-level-progression`.

## Requirements

### Requirement: Planning Settings holds the account's XP income

Planning Settings SHALL offer an XP income with three choices: Not counted (the default), Books per day, and Calculator. Books per day takes a number, decimals allowed, of books of the chosen XP-book rarity and SHALL show it as XP per day. The account stores XP, so changing the rarity keeps the income. Switching from the calculator to Books per day SHALL start from the calculator's figure, and the calculator's answers SHALL stay saved. Clearing the typed amount SHALL count no XP and keep the field. The choices SHALL wait until the account's settings and the calculator's data are read, and a failed read SHALL offer a retry in their place.

#### Scenario: Books per day

- **GIVEN** the XP-book rarity is Epic
- **WHEN** the player types 1.5 books per day
- **THEN** the income is saved as 3,750 XP per day

#### Scenario: Changing the rarity

- **GIVEN** an income of 5 Epic books per day
- **WHEN** the player picks Legendary as the XP-book rarity
- **THEN** the field shows 1 book per day

#### Scenario: Settings saved before XP income existed

- **WHEN** the player opens Planning Settings on cached settings without an XP income
- **THEN** Not counted is selected

### Requirement: The calculator works out XP from weekly sources

The calculator SHALL add up, per week, the books from the arena league, the Guild Raid shop, Rogue Trader, the Crusade shop and other sources, show each source's books, and divide the total by seven. Its figures are V1's:

- Arena crates: Honor Guard 18 Epic and 7 Legendary; Captain 20 Epic, 4 Legendary and 1 Mythic; Chapter Master 22 Epic, 5 Legendary and 1 Mythic.
- Guild Raid: 1,000 credits per boss, 1,500 credits per Mythic book, two weeks per season, at most 18 Mythic books a week. A loop is seven bosses. Bosses of the next tier count only while a tier follows the one cleared.
- Rogue Trader: 57 currency per Mythic book, counted only when the player says they buy books with it. Weekly free shards count for the roster's characters at a blue star or above, without asking; until a roster has synced the calculator asks for a sync.
- Crusade shop: the Mythic books the player says they buy per week. V1 has no such source.

#### Scenario: A guild that loops

- **GIVEN** two full loops and three more bosses in a season
- **WHEN** the calculator works out the Guild Raid shop
- **THEN** it counts 39 bosses, 13 Mythic books a week

#### Scenario: Rogue Trader currency spent elsewhere

- **GIVEN** a roster with blue-star characters
- **WHEN** the player does not spend Rogue Trader currency on XP books
- **THEN** Rogue Trader gives no books

### Requirement: Goal dates wait for the XP their levels need

With an XP income, a goal's date SHALL be the later of its materials and its XP, on the Goals page, in Insights, in project dates and in the preview while creating goals. The XP date counts the owned books first and then the income, both spent in global priority order, and a unit's levels once across its goals. A locked character starts at level 1. A farming-strategy checkpoint SHALL wait for the XP of its own level the same way. Dates SHALL wait for the income to be read instead of being shown as if there were none. A character Ability goal, whose badges and orbs have no estimate, SHALL be dated by its XP alone. A blocked goal stays blocked. Schedule lists raids only, so XP does not change it. Without an income, dates SHALL stay the materials' dates.

#### Scenario: XP takes longer than the materials

- **GIVEN** a Rank goal whose materials are ready in 2 days and whose missing XP takes 3 days of income
- **WHEN** the plan is dated
- **THEN** the goal is done in 3 days

#### Scenario: Two goals share the income

- **GIVEN** two goals that each miss 12,200 XP and an income of 12,200 XP per day
- **WHEN** the plan is dated
- **THEN** the higher-priority goal's XP is ready on day 1 and the other's on day 2

#### Scenario: No income set

- **GIVEN** XP income is Not counted
- **WHEN** a Rank goal misses XP books
- **THEN** its date is its materials' date, and the date's hint says that XP books are not counted

#### Scenario: A checkpoint before the target

- **GIVEN** a Rank goal with a checkpoint whose materials are ready on day 2 and whose level's XP takes 3 days of income
- **WHEN** the plan is dated
- **THEN** the checkpoint shows day 3

### Requirement: A goal can leave its XP to the player

Create goal, on a Rank or character Ability target that needs levels (its last milestone's, when it has any), and Edit goal, on any Rank or character Ability goal, SHALL offer "Manually farm XP", off by default. Such a goal SHALL claim no XP books, have no XP date, and show "Manual XP" in place of its book count. Other goals of the unit SHALL start from the level it leaves the unit at. A goal read from a cache without the choice counts as off.

#### Scenario: Books stay free for the next goal

- **GIVEN** a manual Rank goal ahead of another character's goal, and books for only one of them
- **WHEN** the plan is dated
- **THEN** the books go to the other character's goal

#### Scenario: Machines of War

- **WHEN** the player creates or edits a Machine of War's Ability goal
- **THEN** "Manually farm XP" is not offered
