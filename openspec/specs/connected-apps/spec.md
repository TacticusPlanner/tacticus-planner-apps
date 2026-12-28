# connected-apps Specification

## Purpose

Players let an AI app such as Claude read their planner data, and see and disconnect the apps they let in.

## Requirements

### Requirement: The player decides whether an app may connect

`/connect` SHALL show the name of the app in the request, what it may read, and the host it returns to (or that it runs on this computer), with a Connect and a Cancel button. Either answer SHALL be sent to the API with the query the page was opened with, unchanged, and the browser sent to the address it returns. While an answer is being sent, both buttons SHALL be disabled.

#### Scenario: Connect

- **WHEN** the player presses Connect
- **THEN** the approval is sent and the browser leaves for the app

#### Scenario: Cancel

- **WHEN** the player presses Cancel
- **THEN** the refusal is sent and the browser leaves for the app

#### Scenario: Signed out

- **GIVEN** a signed-out visitor
- **WHEN** an app opens `/connect`
- **THEN** they sign in and return to the same request

#### Scenario: App on this computer

- **WHEN** the app returns to `localhost`
- **THEN** the page says the app runs on this computer and to continue only if they started it

### Requirement: A request that cannot be answered says what to do

When the request is missing or is not one of an app that may connect, `/connect` SHALL say that the link doesn't work and to start again in the app, with a link to Home. When the API cannot be reached it SHALL offer to try again.

#### Scenario: Unknown app

- **WHEN** the API answers 404 for the request
- **THEN** the page says to start again in the app and shows no Connect button

### Requirement: The player can see and disconnect their apps

The account menu SHALL open a "Connected apps" dialog with the address to paste into an AI app, a Copy button, and the connected apps with when each was connected and last used. Disconnect SHALL ask for confirmation and then remove the app from the list.

#### Scenario: Disconnect

- **WHEN** the player confirms Disconnect for Claude
- **THEN** Claude leaves the list

#### Scenario: No apps

- **WHEN** no app is connected
- **THEN** the dialog says so and still shows how to connect one

### Requirement: Connecting apps is hidden until it is on

While the `ConnectedApps` flag is off, the account menu SHALL NOT offer Connected apps and `/connect` SHALL show the not-found page.

#### Scenario: Flag off

- **WHEN** the flag is off
- **THEN** neither can be reached
