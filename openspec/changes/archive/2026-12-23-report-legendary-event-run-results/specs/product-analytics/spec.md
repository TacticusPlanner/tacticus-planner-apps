## ADDED Requirements

### Requirement: A Legendary Event run's result is a declared event

The client SHALL report `legendary_event_run_completed` once per run and browser, the first time the event page shows a run's results within the days after it ended, on any tab. It SHALL carry the event id, the run, the points reached, the target points of the project planned for that run, the points the token plan forecast for the run's end when the page first showed one during the run, the tokens held at the last sync the page saw during the run, the whole hours the run still had at that sync, and the number of teams. Points SHALL be rounded to the nearest hundred. A figure the browser never saw SHALL be null.

#### Scenario: A planned run ends

- **GIVEN** a run whose plan first forecast 21,340 points, a project target of 21,000, and a last sync 5 hours before the end with 3 tokens held
- **WHEN** the player opens the event page the next day with 19,870 points synced
- **THEN** `legendary_event_run_completed` is reported with points 19900, target points 21000, forecast points 21300, 3 tokens left and 5 hours left at sync

#### Scenario: Opening the page again

- **WHEN** the same player opens the event page again
- **THEN** the event is not reported a second time

#### Scenario: The run was played on another device

- **GIVEN** a browser that never opened the event page during the run
- **WHEN** the player opens it there after the run
- **THEN** the event is reported with null forecast points, tokens left and hours left at sync
