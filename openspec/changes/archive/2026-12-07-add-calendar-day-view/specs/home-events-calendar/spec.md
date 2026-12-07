## MODIFIED Requirements

### Requirement: Calendar supports navigating across dates

The calendar SHALL offer Day, Week and Month views, chosen with a toggle and remembered on the device. The Week view SHALL show seven days starting today; the Month view SHALL show one calendar month, as whole weeks with days outside the month muted on desktop and as that month's agenda on mobile. Previous, Next and Today SHALL step by, and return to, the view's day, week or month, and switching view SHALL start from the current one. The user SHALL be able to move to any date range within the data available from `eventsCalendar`.

#### Scenario: Switching to the day view

- **WHEN** the user selects Day
- **THEN** the calendar shows today, labelled with the weekday and date, and Previous / Next move by one day

#### Scenario: Switching to the month view

- **WHEN** the user selects Month
- **THEN** the calendar shows the current calendar month, labelled with the month and year, and Previous / Next move by one month

#### Scenario: Event crossing a week boundary in the month view

- **WHEN** an occurrence runs from a Saturday to the following Wednesday
- **THEN** the desktop month grid draws it as one bar at the end of the first week and another at the start of the next

#### Scenario: Navigating forward within the projection horizon

- **WHEN** the user navigates to a future date range that is within the current projection horizon
- **THEN** the calendar renders the events and placeholders available for that range

#### Scenario: Navigating to a past date range

- **WHEN** the user navigates to a past date range
- **THEN** the calendar renders whatever authored occurrences exist for that range, with no projected placeholders shown for past dates

## ADDED Requirements

### Requirement: The Day view lists the day's events in full

The Day view SHALL list every event running on its day, on desktop and mobile alike, each with its game icon, its full name and its start and end dates and times, and with the Starts or Ends badge when the occurrence starts or ends that day.

#### Scenario: An event already running

- **WHEN** an occurrence started before the viewed day and ends after it
- **THEN** the Day view lists it with its start and end dates and times and no Starts or Ends badge

#### Scenario: An event starting that day

- **WHEN** an occurrence starts on the viewed day
- **THEN** the Day view lists it with the Starts badge
