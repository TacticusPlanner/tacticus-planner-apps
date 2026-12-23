## ADDED Requirements

### Requirement: Tapping the open section's tab goes back to the top

On the phone bottom bar, tapping the tab of the section that is already open SHALL scroll the page back to its top and stay on it: smoothly, or at once when the user prefers reduced motion. When the page is already at its top and is not the section's first page, or is that page narrowed by its address (Goals of one project), the tap SHALL open the section's plain first page. At the top of the plain first page the tap SHALL do nothing and SHALL NOT add a history entry. A section's first page is the one its tab opens: Goals for Plan, Raids for Dailies, and for LE the running Legendary Event's page while one is live and All events while none is. The tap SHALL be reported as `mobile_nav_tapped` in every case. A tap on another section's tab SHALL open that section, however far the page is scrolled. While another section is still loading, a tap on the section on screen SHALL go back to it instead.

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

#### Scenario: Goals of one project

- **GIVEN** a user on a phone is at the top of Goals opened for one project
- **WHEN** they tap Plan
- **THEN** Goals opens with every goal

#### Scenario: Changing their mind while a section loads

- **GIVEN** a user on Goals tapped Dailies and it is still loading
- **WHEN** they tap Plan
- **THEN** Goals opens and Dailies does not
