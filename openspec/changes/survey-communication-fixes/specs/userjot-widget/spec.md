## ADDED Requirements

### Requirement: The changelog is called What's new

The entry points that open the changelog SHALL be labelled "What's new": the account menu and guest menu rows and the desktop feedback button while it shows the unread dot. Search SHALL offer a "What's new" quick action, listed only when a query matches it (including "changelog", "updates", "release notes" and "patch notes"), that opens the widget's Updates list and is disabled with the existing reason when the widget failed to load. The desktop tour's feedback step SHALL say that the button next to the account sends feedback and shows what's new.

#### Scenario: Searching for the changelog

- **WHEN** the user types "patch notes" in search and picks "What's new"
- **THEN** the widget opens its Updates list

#### Scenario: Deep-linked post counts as opened

- **GIVEN** the user opened the newest post through a `?changelog=<id>` link
- **WHEN** the dot stays lit and the user activates What's new
- **THEN** the widget opens its Notifications rather than the same post
