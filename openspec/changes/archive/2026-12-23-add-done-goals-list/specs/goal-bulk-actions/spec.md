## ADDED Requirements

### Requirement: The select bar on the Done status offers Reopen

While the status filter is Done, the select bar SHALL offer **Reopen** in place of Pause, Resume and Mark done, on both platforms, following the same rules as the other bulk actions. It SHALL set every selected goal without a request in flight to Active in one atomic request, with no confirmation, and then clear the selection. Add to project, Remove from project and Delete stay.

#### Scenario: Reopening several done goals

- **GIVEN** the status filter is Done and two goals are selected
- **WHEN** the user activates Reopen
- **THEN** one request sets both to Active, and nothing is selected
