## ADDED Requirements

### Requirement: Home shows the newest changelog post after a release

Home SHALL show the newest public changelog post as an info card below the survey banner, read from the same public updates feed the Changelog entry point uses, while the post was published in the last 14 days and has been neither dismissed nor opened on this device. The card SHALL show the post's title (or "What's new" when it has none), "Released <date>" in the short date format, the post's opening text when the feed has one, a "Read the full changelog" link to `?changelog=<post id>` that opens the post in the feedback widget, and a Dismiss icon button. Dismissing or opening the post SHALL hide the card on this device until a newer post is published. When the feed cannot be read, returns no post, or the post has no readable date, the card SHALL NOT show.

#### Scenario: A recent post shows on Home

- **GIVEN** the newest changelog post was published 3 days ago and this device has not dismissed or opened it
- **WHEN** the user opens Home
- **THEN** the card shows the post's title, its release date and "Read the full changelog"

#### Scenario: Opening the post hides the card

- **WHEN** the user activates "Read the full changelog"
- **THEN** the widget opens on that post and the card no longer shows on this device

#### Scenario: Dismissed until the next post

- **GIVEN** the user dismissed the card
- **WHEN** a newer post is published and the user opens Home
- **THEN** the card shows the newer post

#### Scenario: Old posts stay off Home

- **WHEN** the newest post is more than 14 days old
- **THEN** no card shows
