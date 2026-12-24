## ADDED Requirements

### Requirement: The budget is compared week by week

For an event of two or more weeks where every week has an estimated income, the Budget block SHALL also show a table with one row per week: the week's list total (its Bought + Still to buy), the week's estimated free income and free income plus bonus shipment, and for each of the two what is left at the end of the week, or how far over the list goes, highlighted when over. What is left at the end of a week SHALL be the income of that week and every week before it minus the list totals of the same weeks, so what a week leaves or overspends carries into the next one and the last row equals the whole event's lines. A week with nothing planned SHALL still have its row. A closed note under the table SHALL explain the carry-over, of what is left and of an overspend. A one-week event SHALL NOT show the table.

#### Scenario: The event fits but week 1 goes over

- **WHEN** two weeks each estimate 750 free and 1,000 bonus shipment, and the list has 800 in week 1 and 300 in week 2
- **THEN** the week 1 row shows 800, "50 over" free (+750) and "950 left" with the bonus shipment (+1,750), and the week 2 row shows 300, "400 left" (+750) and "2,400 left" (+1,750)

#### Scenario: Saving up for a later week

- **WHEN** two weeks each estimate 750 free, nothing is planned in week 1 and 1,000 in week 2
- **THEN** week 1 shows "750 left" and week 2 "500 left", and neither is highlighted

#### Scenario: One-week event

- **WHEN** the event has one week with an estimated income
- **THEN** the Budget block shows only the whole event's lines

### Requirement: Week headings show the week's list total

For an event of two or more weeks, each week heading in the All view SHALL show the week's list total, with or without an income estimate, and, for the current and later weeks of an event that hasn't ended, how far the list goes over the free income by the end of that week when it does ("≈ 50 over free income by the end of week 1"), highlighted.

#### Scenario: The overspent week in All

- **WHEN** the event is in week 1, whose list goes 50 over the free income, and the user switches to All
- **THEN** the Week 1 heading shows its list total and "≈ 50 over free income by the end of week 1"

#### Scenario: A past week is not warned about

- **WHEN** the event is in week 2 and week 1's list went over
- **THEN** the Week 1 heading in All shows only its list total
