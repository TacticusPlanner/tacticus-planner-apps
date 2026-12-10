# guild-member-management Specification

## Purpose

Lets verified guild leaders name the guild's players and decide which Planner accounts belong to them, and tells other members where their own claim stands.

## Requirements

### Requirement: The Players card is for callers who can manage members

`/guild/settings` SHALL show a Players card when the guild's `canManageMembers` is true. Otherwise the card and its request SHALL be absent. While loading it SHALL show a skeleton of its rows, and on failure an error with retry that leaves the other settings usable. A 403 `guildVerificationRequired` SHALL refresh the current guild.

The card SHALL list current members, then a collapsed "Former players" group when there are any, in the API's order, which lists current members as the Tacticus guild response does. Each player SHALL show the assigned name, else the synced Tacticus name of a claim that is not rejected, else the masked id; the masked id SHALL show under any name. Members SHALL also show the role, level and claim. A player without a masked id SHALL be shown as an unknown player with the last hit date.

#### Scenario: Plain member opens settings

- **WHEN** a caller with `canManageMembers` false opens `/guild/settings`
- **THEN** there is no Players card and players are not requested

#### Scenario: Desktop layout

- **WHEN** a verified leader opens the card on a viewport at or above 768px
- **THEN** players are table rows, each with one "More actions for <player>" menu holding Set name (or Edit name), Confirm claim and, last, Reject

#### Scenario: Name from the game

- **GIVEN** a member without an assigned name whose pending or verified claimant synced the Tacticus name "Kraken"
- **WHEN** a verified leader opens the card
- **THEN** the member reads "Kraken" with the masked id under it

#### Scenario: Mobile layout

- **WHEN** a verified leader opens the card below 768px
- **THEN** players are cards with the same "…" menu beside the role, and nothing needs horizontal scrolling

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

Each player's actions SHALL sit in one "…" menu (ui-style-guide rule 14): Set or Edit name, "Confirm claim" for pending and rejected claims, and Reject, last and destructive, where `canReject` is true; never a decision on the caller's own claim. Confirming a `differs` or `duplicate` claim and every rejection SHALL ask first. The rejection dialog SHALL say that the account loses its Tacticus user id in Planner and must enter it again.

"Confirm all claims" SHALL be enabled when pending claims with `noAssignedName` exist, SHALL preview exactly those claims, and afterwards SHALL state how many were confirmed and skipped.

On 409 `guildClaimChanged` the list SHALL reload and a message SHALL say the claim changed. Every successful action SHALL refresh the players and the current guild. While an action runs, that player's menu SHALL be disabled.

#### Scenario: Claim changed

- **WHEN** Confirm claim returns 409 `guildClaimChanged`
- **THEN** the list is reloaded and the message says the claim changed and nothing was confirmed

#### Scenario: Confirm all claims

- **GIVEN** two pending claims without an assigned name and one that differs
- **WHEN** a leader opens Confirm all claims
- **THEN** the preview lists two claims

### Requirement: Leaders name players

Set name (or Edit name) SHALL open a dialog (a bottom sheet on phones) with a name field limited to 50 characters, "Save name" and Cancel in the footer, and "Clear name" under the field when the player has a name. A blank name clears it. A failed save SHALL keep the typed text and show the error. An unsaved name SHALL survive a list refresh and closing the dialog without Cancel, and SHALL be dropped on Cancel or leaving the page.

When a name is saved that another listed current member has, the card SHALL warn that automatic matching is off for both.

#### Scenario: Save fails

- **WHEN** saving a name fails
- **THEN** the dialog stays open with the typed name and the error

### Requirement: The Members tab shows assigned names

The Members tab SHALL label each member with the API's `displayLabel`, which puts a leader's name for the player before the linked player name and the masked id. After a name is saved, the tab SHALL show it without a page reload.

#### Scenario: Named member without an account

- **GIVEN** a leader named an unlinked member "Kraken"
- **WHEN** any guildmate opens `/guild/members`
- **THEN** that member reads "Kraken" and not the masked id

### Requirement: Callers see their own claim

On `/guild`, a caller with `callerClaimState` `pending` SHALL see a notice that a leader has yet to confirm them, and who can (see "Waiting callers learn who confirms them"). An Officer or Member SHALL also read that syncing their player data can verify them automatically. A `rejected` caller SHALL be told to contact a leader. A verified caller SHALL see no notice.

A caller with `canManageMembers` and `pendingClaimCount` above 0 SHALL see the count with a link to settings, and on the Settings › General tab. A verified leader SHALL be advised to confirm a second one when no other Leader or Co-Leader is verified, in the Players card.

#### Scenario: Waiting member

- **GIVEN** a Member with a pending claim
- **WHEN** they open `/guild`
- **THEN** the members list is shown with the waiting notice

#### Scenario: Leader with waiting claims

- **GIVEN** a verified leader and three pending claims
- **WHEN** they open `/guild`
- **THEN** a notice with 3 links to `/guild/settings`, and the General settings tab shows 3

### Requirement: Waiting callers learn who confirms them

When the guild has confirmed leaders (`confirmedLeaderMemberIds`), the pending and rejected notices SHALL name them, by their display labels joined with "or" in the app language, and say they confirm the caller in Guild › Settings › General › Players. Without one, a pending Officer or Member SHALL read that the first leader is confirmed by storing a working key. What a pending Leader or Co-Leader reads about keys is in "Waiting leaders are offered a key confirmation".

#### Scenario: Waiting Co-Leader with a confirmed Leader

- **GIVEN** a pending Co-Leader in a guild whose confirmed Leader is "Bob"
- **WHEN** they open `/guild`
- **THEN** the notice asks them to ask Bob to confirm them in Guild › Settings › General › Players

#### Scenario: Waiting Co-Leader without a confirmed leader

- **GIVEN** a pending Co-Leader in a guild with no confirmed leader
- **WHEN** they open `/guild`
- **THEN** the notice says a working key confirms them and links to `/guild/settings/general`

### Requirement: Waiting leaders are offered a key confirmation

The pending notice of a Leader or Co-Leader SHALL say that a working Guild API key confirms them, with a link to `/guild/settings/general`, whether or not the guild has confirmed leaders.

#### Scenario: Waiting Co-Leader with an inactive confirmed Leader

- **GIVEN** a pending Co-Leader in a guild whose confirmed Leader is "Bob"
- **WHEN** they open `/guild`
- **THEN** the notice also offers confirming themselves with a working key, with a link to `/guild/settings/general`

### Requirement: Waiting leaders confirm themselves with a key

On Guild › Settings › General, a pending Leader or Co-Leader SHALL see first a form that sends a Guild API key to `POST guild/claim/confirm-with-key`, with the steps to get a key and the note that Planner only checks it and the guild keeps its saved key. On success the page SHALL use the returned guild. Other callers SHALL NOT see the form.

#### Scenario: Co-Leader confirms with a key

- **GIVEN** a pending Co-Leader in a guild with a confirmed Leader
- **WHEN** they submit a working key of the guild
- **THEN** they are confirmed, the form goes, and the Players card shows

#### Scenario: Rejected Co-Leader

- **GIVEN** a Co-Leader whose claim was rejected
- **WHEN** they open Settings › General
- **THEN** no key confirmation form is shown

### Requirement: A refused key confirmation says why

A `guildClaimRejected` refusal SHALL say that a confirmed leader must confirm the caller; any other refusal SHALL show the API's message. The typed key SHALL stay.

#### Scenario: Claim rejected meanwhile

- **GIVEN** a leader rejected the caller's claim after the page loaded
- **WHEN** they submit a key
- **THEN** the form says a confirmed leader must confirm them
