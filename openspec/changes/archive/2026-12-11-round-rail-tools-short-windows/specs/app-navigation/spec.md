## MODIFIED Requirements

### Requirement: Desktop global bar separates global controls from page context

At viewport widths of at least 768px, the application SHALL show a slim global bar above the main rail, section menu, and page header. It SHALL contain app identity on the left, a navigation search launcher in the middle, and at the far right the existing UserJot feedback button followed by account/preferences access. The feedback button SHALL replace any notification control and SHALL keep its existing behavior, label, and unread indicator. Search and account access SHALL no longer appear in the sidebar. The page header SHALL retain the title/breadcrumb, description, and page tour, and SHALL NOT host the language selector, the feedback button, or the public board link (which moves to the account menu as "Roadmap"). The main rail SHALL retain the general tour button, Create Goal and Sync, in that order at its top, above the section entries. The rail SHALL have one fixed width (88px), with no expand/collapse control and no collapsed state. Every rail entry - tour, Create Goal, Sync, and each section - SHALL show its icon centered in an indicator with a short visible label below it: the three tools (tour, Create Goal, Sync) above the divider in a 40px circle, and each section in a 56×32px pill in the caption size (`text-xs`), wrapping to at most two lines at word boundaries and never hyphenated or clipped in any supported locale; the tour's label is "Tour" and Create Goal's is "New goal" (localized), each with its full name in the tooltip and accessible name. The active section's pill is tinted and outlined and its label bold; Create Goal's circle is filled with the primary colour; Sync's circle takes its status colour. On a window 800px (50rem) tall or less the rail SHALL go compact so it fits without scrolling where it can: tighter spacing, and the three tools' labels become screen-reader only (their tooltips and accessible names still name them). The rail SHALL show no scrollbar; when its entries still do not fit, it scrolls with the wheel, trackpad or touch, and its bottom edge fades out so the cut-off entries read as more below. Each rail entry SHALL show a design-system tooltip on hover and focus with its name, its keyboard shortcut where it has one, and its description or status below. Theme and language selection SHALL be inside the account/preferences menu only on desktop, so there is one language control.

#### Scenario: Desktop global controls are present once

- **WHEN** a user views an authenticated desktop page
- **THEN** one global search launcher, one feedback button, and one top-right account trigger are visible, with no sidebar duplicates and no standalone page-header theme, language, or feedback controls

#### Scenario: Feedback button opens the existing widget

- **WHEN** a user activates the global bar's feedback button
- **THEN** the existing UserJot widget opens, and the public board is reachable from the account menu's Roadmap row

#### Scenario: Narrow desktop remains usable

- **WHEN** a desktop viewport is 768px wide and the section menu is expanded
- **THEN** global controls remain reachable without overlap, optional text truncates or hides with accessible labels retained, and wide page content scrolls within its own area rather than stretching the shell

#### Scenario: Mobile shell is preserved

- **WHEN** the viewport is below 768px
- **THEN** the existing mobile header, bottom navigation, drawer, and child-page tabs remain unchanged, the account drawer follows the shared account card layout (see account-menu), and there is no desktop top bar or section column

#### Scenario: The rail labels every entry and never collapses

- **WHEN** a signed-in user views the desktop main rail in English, German, French or Spanish
- **THEN** on a window taller than 800px, Tour, New goal, Sync and every section show their icon with a label below it (the three tools in round buttons, the sections in oval pills), no label is clipped, and there is no control to collapse or expand the rail

#### Scenario: The rail fits a short laptop window

- **GIVEN** a signed-in user on a 1366×650 window
- **WHEN** they view the desktop main rail
- **THEN** Tour, New goal and Sync show as round buttons without visible labels (named by their tooltips), every section still shows its label, and no scrollbar is shown

#### Scenario: A rail that still overflows scrolls without a scrollbar

- **GIVEN** a window too short for even the compact rail
- **WHEN** the user scrolls the rail with the mouse wheel
- **THEN** the hidden entries scroll into view, no scrollbar is drawn, and the rail's bottom edge fades until the last entry is reached
