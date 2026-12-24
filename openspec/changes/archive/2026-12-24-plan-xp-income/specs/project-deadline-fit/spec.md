## MODIFIED Requirements

### Requirement: Each eligible goal shows whether it fits the project deadline

On Goals scoped to a project whose target has a deadline that has not passed, each eligible goal (Season fit's rule, plus a character Ability goal dated by its XP income) SHALL show "Fits", "During event" or "Misses by N d" beside Done By. Its completion instant is 00:00 UTC on Done By + 1 day. It fits at or before the run's start, is "During event" at or before the run's end, and otherwise misses by N = ceil((completion − end) / 1 day).

- Assumption: Done By is the global-plan date, in UTC calendar days, anchored to each goal's target.

#### Scenario: Legendary Event next run, worked example

- **GIVEN** a project targets the Legendary Event Uthar with no run, and Uthar's next run starts 2026-11-27T00:00Z and ends 2026-12-04T00:00Z, so the deadline is 2026-11-27T00:00Z
- **AND** its Active goals in priority order are Ragnar Rank (Done By Nov 26), Kharn Ascension (Done By Nov 27) and Calgar Rank (Done By Dec 10)
- **WHEN** the fits are computed
- **THEN** the completion instants are 2026-11-27T00:00Z, 2026-11-28T00:00Z and 2026-12-11T00:00Z
- **AND** Ragnar fits (its completion instant equals the deadline)
- **AND** Kharn finishes during the run, shown "During event"
- **AND** Calgar misses the run's end by ceil(7 d / 1 d) = 7, shown "Misses by 7 d"
