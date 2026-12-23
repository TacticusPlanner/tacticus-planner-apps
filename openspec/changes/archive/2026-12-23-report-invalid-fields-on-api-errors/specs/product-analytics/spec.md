## MODIFIED Requirements

### Requirement: Shown API errors are a declared event

The client SHALL report `api_error_shown` when an API call fails and leaves a query with no data to show, or a mutation in its error state. The event SHALL carry the API route template (never the URL), the HTTP status (0 when no response came back), the API's issue code when it sent one, the sorted paths of the fields a validation failure names (`invalid_fields`, empty when it names none; never their values or messages), whether it was a query or a mutation, and the page's route pattern and group. A 401 SHALL NOT be reported, and the same kind, route and status SHALL be reported at most once a minute.

#### Scenario: A background refetch fails

- **WHEN** a query that already shows data refetches and the call fails
- **THEN** no `api_error_shown` is reported

#### Scenario: Saving fails

- **WHEN** an identified user saves a goal and the API answers 409 with an issue code
- **THEN** `api_error_shown` is reported with the route template, status 409, that issue code and `kind` `mutation`

#### Scenario: Validation fails

- **WHEN** an identified user saves goals and the API answers 400 with a message for `goals[0].config.rank.start`
- **THEN** `api_error_shown` is reported with issue code `validation` and `invalid_fields` holding only that field path, and none of the message or the value sent
