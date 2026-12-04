## MODIFIED Requirements

### Requirement: Home offers installing

The app SHALL hold the browser's install prompt from startup and suppress the browser's own mini-infobar. Home SHALL show an install banner at the top of the page, with its other dismissable banners, when the app is not running installed, the banner was not dismissed on this device, and either the browser offered its prompt or the browser has no prompt (iOS, Safari on macOS). Install SHALL open the browser's prompt; where there is none, Show me how SHALL open the install guide. Dismissing the banner SHALL hide it on this device for good. When the browser reports the app installed during the visit, the banner SHALL show the shortcuts tip instead until dismissed.

#### Scenario: Chrome on Android

- **WHEN** Chrome offers its install prompt and the user taps Install on the Home banner
- **THEN** the browser's install prompt opens

#### Scenario: iPhone

- **WHEN** a user on an iPhone opens Home
- **THEN** the banner at the top of Home offers Show me how, which opens the Add to Home Screen steps

#### Scenario: Already installed

- **WHEN** the app runs installed, or a desktop Chromium browser offers no prompt
- **THEN** no install banner shows
