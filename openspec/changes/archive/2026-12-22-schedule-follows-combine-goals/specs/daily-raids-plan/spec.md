## MODIFIED Requirements

### Requirement: Raids Plan includes Today

Raids Plan SHALL compute its schedule from the same Active goals (account-wide, or the selected project's) in canonical global priority order (pooled while Combine goals is on, see "Schedule follows Combine goals") and the same engine run as Today. It SHALL render the complete sequence beginning with Day 1 labeled "Today", followed by Day 2 onward.

#### Scenario: Day columns start with Today

- **GIVEN** an account-wide in-scope farmable schedule
- **WHEN** Raids Plan loads
- **THEN** its first day is Today and matches the Today tab's schedule

#### Scenario: Everything resolves within Day 1

- **GIVEN** all in-scope farmable need resolves within Day 1
- **WHEN** Raids Plan loads
- **THEN** it still renders Today as the complete one-day plan

## ADDED Requirements

### Requirement: Schedule follows Combine goals

While Dailies > Raids' Combine goals chip is on (`daily-raids-today` "Today quick filters", remembered per device), every Schedule day SHALL be planned from the same pool as Today: every in-scope goal's remaining need summed per resource over all its stages, spent longest-to-finish first, ignoring goal priority. This overrides the goal-priority farm order and cell order of "Raids Plan's per-day material schedule". The other plan options and the Raids Filters SHALL NOT change Schedule.

While it is on:

- A cell's owned / target SHALL cover every in-scope goal, in item count units: on Day 1 the same figure as the material's Raids card, and on Day N that figure plus the expected drops of Days 1 to N - 1, rounded down and never above the target.
- A cell SHALL keep the pooled order (longest to finish first) and SHALL show the portraits of the units whose goals still lack the material at the start of that day, in goal-priority order. Stock and expected drops go to goals in priority order, so a goal stops counting as lacking once they cover it and every goal above it.
- The cell's details SHALL name under "Needed by" the units of every goal the figure counts, those already covered included.
- The whole-plan summary, the day totals, the unit filter and the "In your plan" line SHALL come from the pooled plan.
- One line below the toolbar SHALL say that Combine goals is on, that counts cover every goal and that Goals dates still follow goal priority, with a link to Dailies > Raids, where the chip is.

Assumptions:

- An elite node has 6 attempts a day at 10 energy, and an Epic material drops there at an expected 0.714 per raid.
- Drops are random, so later days are expectations.

#### Scenario: Counts match Raids

- **GIVEN** Yazaghor (priority 1) needs 8 Hypermaterial Shifters, Ahriman (priority 2) needs 24 for D2 to A2 (8 per rank-up), the player holds 8, and Combine goals is on
- **WHEN** the player opens Schedule and the pool raids Saim-Hann Elite 27 six times on each of Days 1 to 3
- **THEN** Day 1's cell reads 8/32, the figure on the Raids card
- **AND** Day 2 reads 12/32 (8 + 6 × 0.714 = 12.28) and Day 3 reads 16/32 (8 + 12 × 0.714 = 16.57)
- **AND** each cell shows Ahriman's portrait only, and its details say "Needed by Yazaghor, Ahriman"

#### Scenario: Today matches Raids' list

- **GIVEN** Combine goals is on, Fewer raids is off and no Raids Filter is applied
- **WHEN** the player opens Schedule
- **THEN** its Today card raids the same nodes the same number of times as Today's plan on Raids

#### Scenario: Chip off

- **GIVEN** Combine goals is off
- **WHEN** the player opens Schedule
- **THEN** it is planned in goal-priority order, each cell counts toward the current milestone of the goals it is raided for, and no Combine goals line is shown

#### Scenario: Other plan options stay on Raids

- **GIVEN** Fewer raids is on and Combine goals is off
- **WHEN** the player opens Schedule
- **THEN** the schedule is the same as with Fewer raids off
