## ADDED Requirements

### Requirement: Local read failures are a declared event

The client SHALL report `local_read_failed` when local reads fail after their own retry, with the reads that failed (`catalog:<dataset>`, `player:<chunk>` or `composite:<name>`, never ids) and each read's error name. Failures within 2 seconds SHALL be sent as one event, each read at most once per page load, and at most 5 events per page load. It SHALL carry no player data.

#### Scenario: Several cards fail together

- **WHEN** the Legendary Events, characters and events-calendar reads fail within the same second
- **THEN** one `local_read_failed` is reported listing the three reads and their error names

#### Scenario: Retrying a broken read

- **WHEN** the user taps Retry on a read that was already reported and it fails again
- **THEN** no further `local_read_failed` is reported for it in this page load

### Requirement: A reset of local data is a declared event

The client SHALL report `local_data_reset` when the user confirms Reset local data, with the outcome (`deleted`, `blocked` or `stuck`) and how many local reads were failing, sent at once so it leaves before the reload.

#### Scenario: Resetting

- **WHEN** an identified user confirms Reset local data and both databases are deleted
- **THEN** `local_data_reset` is reported with outcome `deleted` before the page reloads
