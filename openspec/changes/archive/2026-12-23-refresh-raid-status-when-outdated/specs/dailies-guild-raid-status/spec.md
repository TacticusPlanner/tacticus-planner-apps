## MODIFIED Requirements

### Requirement: Status refresh happens once per page visit, not on a timer

The page SHALL request status once when the Guild Raids page mounts and SHALL show cached/persisted status immediately without waiting on a sync. On mount, if the returned `observedAt` is more than one hour old, or the read indicates the guild has no observation yet, the page SHALL automatically issue exactly one forced-refresh request in the background. When a later read replaces a shown status with the never-observed answer, the page SHALL also issue one forced refresh. The page SHALL NOT schedule any other automatic revalidation while it stays mounted; the next automatic check SHALL only occur on a subsequent mount (e.g. navigating back to the page).

A manual refresh action, local to the Guild Raids page, SHALL request forced refresh and SHALL be disabled while a refresh is pending so the page cannot issue overlapping refresh actions. Because the API enforces its own cooldown, a refresh request inside that window SHALL return the current persisted result rather than an error, and the page SHALL treat it as an ordinary successful response.

When refresh returns retained stale data, the page SHALL keep it visible with a stale warning and observation time. When refresh fails and no retained status exists, the page SHALL show a retryable error. Manual status refresh SHALL NOT trigger guild roster synchronization or player-data synchronization.

#### Scenario: Page mount triggers a background check for stale data

- **WHEN** the Guild Raids page mounts and the persisted observation is over one hour old
- **THEN** the page renders the cached status immediately and issues one background refresh request without blocking the initial render

#### Scenario: Recently observed status needs no automatic refresh

- **WHEN** the page mounts and the persisted observation is under one hour old
- **THEN** the page renders it and does not issue an automatic refresh request

#### Scenario: Mounted page does not poll

- **WHEN** the user keeps the page open and mounted past the one-hour threshold without navigating away
- **THEN** no automatic refresh occurs until the next time the page mounts

#### Scenario: Manual refresh is already running

- **WHEN** the user activates refresh and the forced request is pending
- **THEN** the refresh action is disabled and no second forced request is started

#### Scenario: Stale fallback is returned

- **WHEN** the API returns status marked stale after an upstream failure
- **THEN** the page retains the status and clearly identifies when it was observed

#### Scenario: Cached status turns out to be unusable

- **GIVEN** a cached status under one hour old
- **WHEN** the background read answers that the guild has no observation
- **THEN** the page issues one automatic refresh and shows its result

#### Scenario: Automatic refresh of a never-observed status fails

- **WHEN** the automatic refresh fails and later reads still answer that the guild has no observation
- **THEN** no further automatic refresh is issued on this page visit
