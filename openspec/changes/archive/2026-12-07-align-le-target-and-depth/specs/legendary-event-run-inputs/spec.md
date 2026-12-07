## ADDED Requirements

### Requirement: A Done run shows no inputs

Wherever a run is listed with its inputs (the plan wizard's Assumptions lists runs 1–3), a run labelled Done SHALL show "This run is over: your synced progress already counts its missions and packs." instead of its mission counts and paid fields: nothing reads a Done run's inputs.

#### Scenario: Run 1 is over

- **GIVEN** run 1 is Done and run 2 is next
- **WHEN** the plan wizard's Assumptions list the runs
- **THEN** run 1 shows the note and no "0 of 10 done" or Plan to complete, and runs 2 and 3 show their missions
