## ADDED Requirements

### Requirement: A Legendary Event run's result is a declared event

The client SHALL report `legendary_event_run_completed` once per run and browser, the first time the event page is open within five days after the run's scheduled end with its figures known, on any tab. Signing out clears what the browser remembers, so signing back in within those days reports the run again. A browser that can't store that it reported the run SHALL NOT report it.

The event SHALL carry the event id, the run, the points reached, the target points of the project planned for that run, the points the token plan forecast for the run's end when the page first showed one during the run, the tokens held at the last sync the page saw during the run, the whole hours the run still had at that sync, and the number of teams. Points SHALL be rounded to the nearest hundred. A figure the browser never saw SHALL be null.

- **Points** are the synced points of a sync from after the run's end; the report waits for one. When that sync failed, they are the run record's.
- **Target** is the active project's that targets the run, else the last one the page saw during the run (the project may target the next run by then). The report waits until the projects are read.
- **Forecast, tokens and hours** are taken only from a sync made during the run, and the forecast only once the account's planning settings are read.

#### Scenario: A planned run ends

- **GIVEN** a run whose plan first forecast 21,340 points, a project target of 21,000, and a last sync 5 hours before the end with 3 tokens held
- **WHEN** the player opens the event page the next day with 19,870 points synced
- **THEN** `legendary_event_run_completed` is reported with points 19900, target points 21000, forecast points 21300, 3 tokens left and 5 hours left at sync

#### Scenario: The last points came after the last sync of the run

- **GIVEN** a run last synced at 15,000 points, after which the player reached 19,870
- **WHEN** the player opens the event page the next day and the sync on opening finishes
- **THEN** the event is reported with points 19900

#### Scenario: The run's last progress was early

- **GIVEN** a player whose last clear was on the run's second day
- **WHEN** the player opens the event page the day after the run ended
- **THEN** the event is reported

#### Scenario: The project moved on to the next run

- **GIVEN** a project that targeted run 2 with 21,000 points and was replanned for run 3 during run 2
- **WHEN** run 2's event is reported
- **THEN** its target points are 21000

#### Scenario: Opening the page again

- **WHEN** the same player opens the event page again
- **THEN** the event is not reported a second time

#### Scenario: The run was played on another device

- **GIVEN** a browser that never opened the event page during the run
- **WHEN** the player opens it there after the run
- **THEN** the event is reported with null forecast points, tokens left and hours left at sync
