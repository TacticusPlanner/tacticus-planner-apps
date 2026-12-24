## ADDED Requirements

### Requirement: A fixed-list route parameter is reported by value

Where a route declares that a parameter only takes values from a fixed list (a page's tabs), the reported route pattern SHALL carry that value instead of the parameter's placeholder, so each tab is a route of its own in page views, web vitals and every other event that names its page. A value outside the list, and every parameter not declared this way, SHALL stay a placeholder.

#### Scenario: Each tab of an event page is a route of its own

- **WHEN** an identified user opens `/legendary-events/shadowsun/run` and then switches to the Plan tab
- **THEN** one `$pageview` is reported for `/legendary-events/:eventId/run` and one for `/legendary-events/:eventId/plan`, and neither carries `shadowsun`

#### Scenario: An event page address with an unknown tab

- **WHEN** an identified user opens `/legendary-events/shadowsun/anything-else`
- **THEN** the `$pageview` is reported for `/legendary-events/:eventId/:tab`

### Requirement: A page's query tab is part of the reported route

Where a page keeps its tab in a query parameter, its route SHALL declare the parameter, its tabs and the default one, and the reported route pattern SHALL end with the open tab as an extra segment. The default tab, and a value that is no tab, SHALL report the route alone. No other query value SHALL be reported.

#### Scenario: A query tab is a route of its own

- **WHEN** an identified user opens `/library/raid-bosses/Hive` and then switches to its Meta tab (`?tab=meta&season=…`)
- **THEN** one `$pageview` is reported for `/library/raid-bosses/:entityId` and one for `/library/raid-bosses/:entityId/meta`, and neither carries the boss or the season

#### Scenario: A metric measured before a tab switch

- **GIVEN** an identified user loads `/library/shops?shop=war` and switches to the Guild tab before that page's LCP is sent
- **WHEN** the LCP metric is reported
- **THEN** it is reported against `/library/shops/war`

## MODIFIED Requirements

### Requirement: Web vitals are reported with diagnostic attribution

While a user is identified, the client SHALL report Core Web Vitals (CLS, INP, LCP, FCP) for the pages they use, each labelled with the route pattern of the page the metric was measured on. CLS, INP and LCP SHALL carry diagnostic attribution limited to element selectors, the interaction type, the LCP resource URL without its query string, and timing values. Attribution SHALL NOT include text content, input values or any URL parameter or query values.

#### Scenario: A metric is sent after the user has moved on

- **GIVEN** an identified user loads `/library/characters/abc-123` and navigates to `/home` before that page's LCP is sent
- **WHEN** the LCP metric is reported
- **THEN** it is reported against `/library/characters/:entityId`, not `/home`

#### Scenario: A layout shift or slow interaction is sent from a later page

- **GIVEN** an identified user's page shifts, or responds slowly to a tap, on `/legendary-events/:eventId/run`, and the user then moves to `/home`
- **WHEN** the CLS or INP value is sent from `/home` as the page is hidden
- **THEN** the metric is labelled with `/legendary-events/:eventId/run`, the route open at its largest shift or at its slowest interaction, in its own `web_vitals_<metric>_route` property
- **AND** the event's own path is that route only when every metric it carries was measured there

#### Scenario: A layout shift is attributed

- **WHEN** a CLS value is reported for an identified user
- **THEN** it carries the selector of the element with the largest shift, its time and its value, and no text from the page

#### Scenario: A slow interaction is attributed

- **WHEN** an INP value is reported for an identified user
- **THEN** it carries the selector of the interaction target, the interaction type and the input-delay, processing and presentation timings, and no input value
