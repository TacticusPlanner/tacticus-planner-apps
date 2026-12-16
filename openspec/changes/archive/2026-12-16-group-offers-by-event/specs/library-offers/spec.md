## ADDED Requirements

### Requirement: Offers can be grouped by event

The page SHALL offer Group by None (default) or Event, carried in the URL as `group`. Grouped by event, the filtered and sorted offers SHALL be shown in closed sections, one per event that sells them, read from the offer id or from the API's `eventKind` and `eventNumber`. Sections SHALL follow the sort, with the group of the best offer first, and offers that no event sells SHALL come last.

#### Scenario: Group by event

- **WHEN** the user picks Group by Event with a battle pass, a Quest bundle and a Blackstone pack listed
- **THEN** the sections are "Battle pass 44", "Quest event 91" and "Not tied to an event", all closed, and opening one lists its offers

#### Scenario: Event kinds

- **WHEN** offers of a seasonal event, the Advent calendar, a Hero Release Event, a Legendary Event pass, a home screen event or a campaign event are listed
- **THEN** each event's offers share one section

### Requirement: An event section summarises its offers

An event section SHALL be titled with the event's name and SHALL summarise its kind, its number of offers, its calendar days and its best value for money. A calendar's offers SHALL be listed in day order.

#### Scenario: Calendar days

- **WHEN** Advent calendar offers of days 2, 1 and 2 are listed
- **THEN** their section lists day 1 first and says 2 days
