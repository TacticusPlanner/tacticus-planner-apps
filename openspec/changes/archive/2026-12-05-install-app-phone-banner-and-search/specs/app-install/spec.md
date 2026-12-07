## MODIFIED Requirements

### Requirement: Home offers installing

The app SHALL hold the browser's install prompt from startup and suppress the browser's own mini-infobar. On phones, Home SHALL show an install banner at the top of the page, with its other dismissable banners, when the app is not running installed, the banner was not dismissed on this device, and either the browser offered its prompt or the browser has no prompt (iOS). Install SHALL open the browser's prompt; where there is none, Show me how SHALL open the install guide. Dismissing the banner SHALL hide it on this device for good. When the browser reports the app installed during the visit, the banner SHALL show the shortcuts tip instead until dismissed. Home SHALL NOT show the install banner on desktop.

#### Scenario: Chrome on Android

- **WHEN** Chrome offers its install prompt and the user taps Install on the Home banner
- **THEN** the browser's install prompt opens

#### Scenario: iPhone

- **WHEN** a user on an iPhone opens Home
- **THEN** the banner at the top of Home offers Show me how, which opens the Add to Home Screen steps

#### Scenario: Desktop

- **WHEN** a user opens Home in a desktop browser that offers its install prompt
- **THEN** no install banner shows

#### Scenario: Already installed

- **WHEN** the app runs installed
- **THEN** no install banner shows

## ADDED Requirements

### Requirement: Navigation search opens the install guide

Navigation search SHALL offer an Install app quick action to a signed-in user whenever the account menu shows its Install app row. Choosing it SHALL open the same install guide as that row.

#### Scenario: Installing from search on desktop

- **WHEN** a signed-in user in desktop Chrome opens search and chooses Install app
- **THEN** the install guide opens, with Install for the browser's prompt where it is offered

#### Scenario: Nothing to install

- **WHEN** the app runs installed, or the browser cannot install web apps
- **THEN** search does not list Install app
