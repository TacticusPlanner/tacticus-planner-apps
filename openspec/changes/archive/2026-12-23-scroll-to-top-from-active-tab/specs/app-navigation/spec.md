## ADDED Requirements

### Requirement: Tapping the open section's tab goes back to the top

On the phone bottom bar, tapping the tab of the section that is already open SHALL scroll the page back to its top and stay on it: smoothly, or at once when the user prefers reduced motion. When the page is already at its top and is not the section's first page, the tap SHALL open the section's first page. At the top of the first page the tap SHALL do nothing and SHALL NOT add a history entry. A section's first page is the one its tab opens: Goals for Plan, Raids for Dailies, and for LE the running Legendary Event's page while one is live and All events while none is. The tap SHALL be reported as `mobile_nav_tapped` in every case. A tap on another section's tab SHALL open that section, however far the page is scrolled.

#### Scenario: Scrolled page

- **GIVEN** a user on a phone has scrolled down Plan's Schedule
- **WHEN** they tap Plan
- **THEN** Schedule scrolls smoothly to its top and stays open

#### Scenario: Top of another page of the section

- **GIVEN** a user on a phone is at the top of Plan's Schedule
- **WHEN** they tap Plan
- **THEN** Goals opens

#### Scenario: Top of the first page

- **GIVEN** a user on a phone is at the top of Goals
- **WHEN** they tap Plan
- **THEN** nothing changes, and Back still leads to the page before Goals

#### Scenario: Reduced motion

- **GIVEN** a user who prefers reduced motion has scrolled down Home
- **WHEN** they tap Home
- **THEN** the page jumps to its top without an animation
