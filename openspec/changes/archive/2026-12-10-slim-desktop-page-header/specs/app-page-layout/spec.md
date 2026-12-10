## MODIFIED Requirements

### Requirement: Every page has one page header

The app shell SHALL render the page header above every page: the page's title (its `<h1>`), its one-line description, the help action ("Tour this page"), then a divider. On desktop (at least 768px) the header SHALL be one slim row, 48px tall: the title, then the description right after it in muted text (cut short with an ellipsis when the row runs out of room), then at the right end the help action as an icon button named "Tour this page" by its tooltip and accessible name. A page that has settings SHALL show one "Settings" button at the right end of the title row, after the help action; the page supplies it, and a page without settings shows nothing there. On desktop (at least 768px) the Settings button SHALL show the settings icon and the label "Settings". On mobile (below 768px) it SHALL be an icon button in the mobile header, next to the icon-only tour button, with the accessible name "Settings".

Every page in the navigation SHALL register its own page tour, so the header's "Tour this page" action is present on it. A tour step whose target may be absent (an empty list, a loading report, a control only a guild Leader or Co-Leader sees) SHALL be skipped when its target is not on the page.

#### Scenario: Desktop header with settings

- **GIVEN** a page that has settings, at 1440px
- **WHEN** it renders
- **THEN** the header is one row: the title, the description right after it, and at the right end the tour icon button and a "Settings" button with its icon

#### Scenario: Mobile header with settings

- **GIVEN** the same page at 390px
- **WHEN** it renders
- **THEN** the mobile header shows a Settings icon button named "Settings" beside the tour button

#### Scenario: Tour on Guild Members

- **GIVEN** a guild member who is not a Leader or Co-Leader, on Guild › Members
- **WHEN** they start "Tour this page"
- **THEN** the tour covers the guild summary and the member list, and skips the Sync and Delete actions they do not see

#### Scenario: Page without settings

- **WHEN** a page with no settings renders
- **THEN** its header shows no Settings button and leaves no empty space for one
