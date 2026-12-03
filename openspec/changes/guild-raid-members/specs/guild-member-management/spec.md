## Purpose

Lets verified guild leaders name the guild's players and decide which Planner accounts belong to them, and tells other members where their own claim stands.

## ADDED Requirements

### Requirement: The Players card is for callers who can manage members

`/guild/settings` SHALL show a Players card when the guild's `canManageMembers` is true. Otherwise the card and its request SHALL be absent. While loading it SHALL show a loading state, and on failure an error with retry that leaves the other settings usable. A 403 `guildVerificationRequired` SHALL refresh the current guild.

The card SHALL list current members, then a collapsed "Former players" group when there are any, in the API's order, which lists current members as the Tacticus guild response does. Each player SHALL show the assigned name, else the synced Tacticus name of a claim that is not rejected, else the masked id; the masked id SHALL show under any name. Members SHALL also show the role, level and claim. A player without a masked id SHALL be shown as an unknown player with the last hit date.

#### Scenario: Plain member opens settings

- **WHEN** a caller with `canManageMembers` false opens `/guild/settings`
- **THEN** there is no Players card and players are not requested

#### Scenario: Desktop layout

- **WHEN** a verified leader opens the card on a viewport at or above 768px
- **THEN** players are table rows whose Actions column holds Set name, edited in place, beside Confirm and Reject

#### Scenario: Name from the game

- **GIVEN** a member without an assigned name whose pending or verified claimant synced the Tacticus name "Kraken"
- **WHEN** a verified leader opens the card
- **THEN** the member reads "Kraken" with the masked id under it

#### Scenario: Mobile layout

- **WHEN** a verified leader opens the card below 768px
- **THEN** players are cards whose actions do not need horizontal scrolling

### Requirement: Claims show why they wait

A member without a claim SHALL read "No Planner account". A verified claim SHALL show how it was verified. A pending claim SHALL show the claimant's Tacticus name, or that it is unknown until they sync, and:

- `matches` on a Leader or Co-Leader: names match, confirmation needed;
- `differs`: a warning with both names;
- `duplicate`: a warning that the name is used twice;
- `noAssignedName`: that confirming also sets the name, when the Tacticus name is known.

A rejected claim SHALL say it was rejected before and can still be confirmed.

#### Scenario: Names differ

- **GIVEN** a player assigned "Dark" claimed by an account whose Tacticus name is "Bob"
- **WHEN** a leader views the claim
- **THEN** both names are shown with a warning

### Requirement: Leaders decide on claims

Confirm SHALL be offered for pending and rejected claims and Reject where `canReject` is true, never on the caller's own claim. Confirming a `differs` or `duplicate` claim and every rejection SHALL ask first. The rejection dialog SHALL say that the account loses its Tacticus user id in Planner and must enter it again.

"Confirm all" SHALL be enabled when pending claims with `noAssignedName` exist, SHALL preview exactly those claims, and afterwards SHALL state how many were confirmed and skipped.

On 409 `guildClaimChanged` the list SHALL reload and a message SHALL say the claim changed. Every successful action SHALL refresh the players and the current guild. While an action runs, that player's actions SHALL be disabled.

#### Scenario: Claim changed

- **WHEN** Confirm returns 409 `guildClaimChanged`
- **THEN** the list is reloaded and the message says the claim changed and nothing was confirmed

#### Scenario: Confirm all

- **GIVEN** two pending claims without an assigned name and one that differs
- **WHEN** a leader opens Confirm all
- **THEN** the preview lists two claims

### Requirement: Leaders name players

Each player SHALL have a name editor limited to 50 characters, with save, cancel and clear. A blank name clears it. A failed save SHALL keep the typed text and show the error. An unsaved name SHALL survive a list refresh, and SHALL be dropped on leaving the page.

When a name is saved that another listed current member has, the card SHALL warn that automatic matching is off for both.

#### Scenario: Save fails

- **WHEN** saving a name fails
- **THEN** the editor stays open with the typed name and the error

### Requirement: The Members tab shows assigned names

The Members tab SHALL label each member with the API's `displayLabel`, which puts a leader's name for the player before the linked player name and the masked id. After a name is saved, the tab SHALL show it without a page reload.

#### Scenario: Named member without an account

- **GIVEN** a leader named an unlinked member "Kraken"
- **WHEN** any guildmate opens `/guild/members`
- **THEN** that member reads "Kraken" and not the masked id

### Requirement: Callers see their own claim

On `/guild`, a caller with `callerClaimState` `pending` SHALL see a notice that a leader has yet to confirm them, and, as a Leader or Co-Leader, that storing a working key verifies them only when the guild has no verified leader. An Officer or Member SHALL also read that syncing their player data can verify them automatically. A `rejected` caller SHALL be told to contact a leader. A verified caller SHALL see no notice.

A caller with `canManageMembers` and `pendingClaimCount` above 0 SHALL see the count with a link to settings. A verified leader SHALL be advised to confirm a second one when no other Leader or Co-Leader is verified, in the Players card.

#### Scenario: Waiting member

- **GIVEN** a Member with a pending claim
- **WHEN** they open `/guild`
- **THEN** the members list is shown with the waiting notice

#### Scenario: Leader with waiting claims

- **GIVEN** a verified leader and three pending claims
- **WHEN** they open `/guild`
- **THEN** a notice with 3 links to `/guild/settings`
