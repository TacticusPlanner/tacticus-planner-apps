## ADDED Requirements

### Requirement: Rage taps are a declared event

The client SHALL report `rage_tap` once per burst when an identified user taps the same control 3 or more times within 1 second. The event SHALL name the control only by its nearest test id with record ids replaced, its kind (`data-slot`, role or tag) and whether it was disabled, plus the viewport band and the page's route pattern and group. It SHALL carry no page text. Taps in text entry, on sliders, on plain text and inside controls marked `data-rapid-taps` SHALL NOT count.

#### Scenario: Tapping a control that does nothing

- **WHEN** an identified user taps a disabled Sync button 4 times within a second
- **THEN** one `rage_tap` is reported naming the button's test id, `is_disabled` true and the page's route pattern, and none of the button's text

#### Scenario: Using a stepper

- **WHEN** an identified user taps a number stepper's + button 5 times quickly
- **THEN** no `rage_tap` is reported

### Requirement: Shown API errors are a declared event

The client SHALL report `api_error_shown` when an API call fails and leaves a query with no data to show, or a mutation in its error state. The event SHALL carry the API route template (never the URL), the HTTP status (0 when no response came back), the API's issue code when it sent one, whether it was a query or a mutation, and the page's route pattern and group. A 401 SHALL NOT be reported, and the same kind, route and status SHALL be reported at most once a minute.

#### Scenario: A background refetch fails

- **WHEN** a query that already shows data refetches and the call fails
- **THEN** no `api_error_shown` is reported

#### Scenario: Saving fails

- **WHEN** an identified user saves a goal and the API answers 409 with an issue code
- **THEN** `api_error_shown` is reported with the route template, status 409, that issue code and `kind` `mutation`

## MODIFIED Requirements

### Requirement: Only declared events are captured

The client SHALL report only events the product has explicitly declared. It SHALL NOT enable automatic capture of clicks, taps, form interactions, keystrokes, or input values, and SHALL NOT record or replay user sessions. A declared event MAY be derived from taps (such as `rage_tap`) as long as it carries no input value or page text. Every reported event SHALL carry the app version of the build that sent it (`app_version`), including after the user signs out and back in, so any event can be attributed to a release. Exception events SHALL also carry it as `build_version`, because Error Tracking sets `app_version` from the release it resolves from the stack's script files, and a script file left unchanged across builds resolves to the first build that shipped it.

#### Scenario: Events name the build that sent them

- **WHEN** an identified user's page view, web vitals or exception event is sent from a versioned build
- **THEN** the event carries that build's app version

#### Scenario: Exceptions keep the build that sent them

- **WHEN** an exception is thrown from a script file that is unchanged since an earlier build
- **THEN** the exception's `build_version` names the build that sent it, whatever release Error Tracking resolves

#### Scenario: Interacting with the planner

- **WHEN** an identified user clicks buttons, edits fields, and types into planner inputs at a normal pace
- **THEN** no event is reported for those interactions and no input value is transmitted

#### Scenario: No session recording

- **WHEN** an identified user uses the app
- **THEN** no session recording or replay of their activity is captured

### Requirement: Client errors are a declared event

A client error (see `client-error-reporting`) SHALL be the only exception event (`$exception`) the client reports, so it appears in error tracking. It SHALL follow every privacy rule of this capability: identified users only, pseudonymous identity, no input values, no route parameters or query strings. The SDK's own exception autocapture SHALL stay off. A failed API call that a page shows is reported as `api_error_shown`, not as an exception.

#### Scenario: Error while editing a goal

- **WHEN** an identified user has typed into a goal form and an uncaught error occurs
- **THEN** the reported exception carries the message, stack, route group and app version, and none of the typed values
