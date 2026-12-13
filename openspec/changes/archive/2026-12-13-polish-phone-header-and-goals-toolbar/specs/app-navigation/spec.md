## MODIFIED Requirements

### Requirement: The phone header carries the page picker or the logo, and shrinks on scroll

Below 768px the header SHALL be one 4rem row. On a page in a section with child pages it SHALL show the page picker (the section's name over the page's name with a chevron, opening the sheet of the section's pages), then the section's own actions, Feedback and the page tour. On Home, and on a page without a picker, it SHALL show the logo with the Beta (or Staging) badge and no "Planner" word; Home's h1 stays for screen readers only. A signed-in user's Home header SHALL show Feedback, What's new (with its unread dot), the page tour and the account avatar, which opens the account sheet; the avatar SHALL NOT carry an unread dot. A signed-out visitor SHALL get Sign in and the preferences button instead of Feedback, What's new and the avatar. The header SHALL have no Menu (☰) button and no description line. Once the page scrolls down past 3rem the row SHALL shrink to 3rem and the picker's section caption SHALL hide, and it SHALL grow back near the top; sticky strips follow the header's actual height. Shrinking or growing SHALL NOT move the page under the header or change the page's height (the header keeps the 1rem it gives up as a bottom margin).

#### Scenario: Home header

- **WHEN** a signed-in user opens Home on a phone
- **THEN** the header shows the logo, the Beta badge, Feedback, What's new, the page tour and the avatar, and no Menu button

#### Scenario: Section page header

- **WHEN** a signed-in user opens Guild > Members on a phone
- **THEN** the header shows the page picker reading Guild over Members, Feedback and the page tour, and no avatar

#### Scenario: Scrolled header

- **WHEN** the user scrolls a section page down
- **THEN** the header row shrinks to 3rem and only the page's name shows in the picker

#### Scenario: The page does not jump when the header shrinks

- **WHEN** the user scrolls a section page past the point where the header shrinks, or back to the top where it grows
- **THEN** the content under the header stays where it was on screen and the page's height does not change
