## MODIFIED Requirements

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
