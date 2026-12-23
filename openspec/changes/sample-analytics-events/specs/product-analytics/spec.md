## ADDED Requirements

### Requirement: High-volume events are sampled per user

To stay inside the analytics project's monthly event allowance, the client SHALL send `$web_vitals` for 25% of users, `legendary_event_next_token_shown` for 20%, `legendary_event_tab_viewed` for 25% and `mobile_nav_tapped` for 10%. Whether a user is in a stream's sample SHALL come from a stable hash of their analytics id and the stream name, so a user gets the same answer on every visit and device, and each stream draws its own sample. Each sampled event that is sent SHALL carry its stream's `sample_rate`. Every other declared event is sent in full.

#### Scenario: A user outside the web vitals sample

- **GIVEN** an identified user whose analytics id falls outside the 25% web vitals sample
- **WHEN** a web vitals metric is measured on a page they use
- **THEN** no `$web_vitals` event is sent for them, and their page views and other events are sent as before

#### Scenario: A user inside the sample

- **WHEN** an identified user inside the web vitals sample has a metric reported
- **THEN** the `$web_vitals` event is sent with `sample_rate` 0.25, and the same user is inside that sample on every later visit

#### Scenario: A user outside the menu tap sample

- **GIVEN** an identified user outside the 10% `mobile_nav_tapped` sample
- **WHEN** they tap a section in the phone bar and open the page
- **THEN** no `mobile_nav_tapped` event is sent, and the `$pageview` is

### Requirement: Routine sign-in steps are sampled per user

The client SHALL send the routine `auth_step` steps (a cached-token restore that succeeded, a hidden-frame check that succeeded or was skipped, a skipped quiet renewal) for 5% of users, sampled and tagged as above. Steps that failed, quiet renewals started or returned, and interactive redirects SHALL always be sent.

#### Scenario: A failed sign-in step is never sampled out

- **GIVEN** an identified user outside the routine sign-in sample
- **WHEN** their cached-token restore succeeds on one page load and fails on another
- **THEN** the successful restore is not sent and the failed one is sent, without `sample_rate`

### Requirement: Page leaves are not reported

The client SHALL NOT send PostHog's `$pageleave` event. Time on a page is read from the next page view's `$prev_pageview_duration`.

#### Scenario: Closing the tab

- **WHEN** an identified user closes the tab on a page
- **THEN** no `$pageleave` event is sent
