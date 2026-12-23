## MODIFIED Requirements

### Requirement: The search restarts only when its inputs change

The search SHALL restart only when the settled draft economy (see `legendary-event-plan-wizard`) changes; it runs on the default team adjustments, so Teams-step edits do not restart it. The planning inputs (catalog event, roster, stored plan, goal targets, unit power) SHALL be frozen when the wizard first has them all, so background refetches and late translation loads do not restart it. A roster sync while the wizard is open is planned with once the user presses Update plan (see `legendary-event-plan-wizard`).

#### Scenario: A refetch does not restart the search

- **GIVEN** the search is in its third round
- **WHEN** the stored plan is refetched with unchanged data, or the character-name translations finish loading
- **THEN** the search continues from where it was and does not start again from round 1
