## ADDED Requirements

### Requirement: Roster share link actions are declared events

The client SHALL report `roster_share_link_created` (with whether it replaced a link), `roster_share_link_copied` (with `copy` or `share`) and `roster_share_link_turned_off` from the Share roster dialog. They SHALL carry neither the token nor the URL. The shared roster page SHALL report its page view with the route pattern `/shared/roster/:token`, never the token.

#### Scenario: Replacing a link

- **WHEN** an identified player confirms Create new link
- **THEN** `roster_share_link_created` is reported with `replaced: true` and no token
