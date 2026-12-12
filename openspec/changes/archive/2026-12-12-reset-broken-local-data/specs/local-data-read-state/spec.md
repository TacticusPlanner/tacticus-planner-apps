## ADDED Requirements

### Requirement: A failed local read offers a reset of the device's local data

Wherever a failed local read offers Retry, it SHALL also offer Reset local data, shown after Retry. Reset SHALL ask for confirmation first. Confirming SHALL delete the player-data and game-catalog databases and reload the page, so the app downloads both again. Reset SHALL NOT clear Web Storage, so the sign-in cache and device preferences survive.

#### Scenario: Every Home card fails to read

- **GIVEN** the device's local databases are broken, so every local read on Home fails
- **WHEN** the user taps Reset local data on any card and confirms
- **THEN** both databases are deleted, the page reloads, the data is downloaded again and Home renders it, with the user still signed in

#### Scenario: Cancelling the reset

- **WHEN** the user taps Reset local data and then Cancel
- **THEN** nothing is deleted and the failure presentation stays

### Requirement: A reset never waits without a bound

A database delete that another tab blocks, or that does not answer, SHALL NOT leave the reset dialog waiting: it SHALL say why and offer Reload now.

#### Scenario: Another tab blocks the delete

- **GIVEN** another open planner tab holds a database open and does not release it
- **WHEN** the user confirms the reset
- **THEN** the dialog asks the user to close their other planner tabs and offers Reload now, and the page reloads by itself once the other tab closes

#### Scenario: The delete never answers

- **WHEN** a database delete neither finishes nor reports a blocker within 8 seconds
- **THEN** the dialog says clearing is taking longer than expected and offers Reload now

### Requirement: Home cards that read local data offer the same recovery

Home's Daily raids, Legendary Event, Upcoming events and Events calendar cards SHALL offer Retry and Reset local data under their own error copy while a local read is failing, and keep their plain error copy when only a server request failed.

#### Scenario: Legendary Event card cannot read

- **WHEN** the Legendary Events read fails on Home
- **THEN** the card shows "Couldn't load Legendary Events." with Retry and Reset local data

#### Scenario: Raids card failure from the server

- **GIVEN** the goal plan request failed and no local read is failing
- **WHEN** Home shows the Daily raids card
- **THEN** it shows "Couldn't load today's raids." without Reset local data
