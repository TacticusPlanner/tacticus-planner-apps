## MODIFIED Requirements

### Requirement: Confirmed leaders change the levels

When the guild's `canManageMembers` is true, the card SHALL offer a choice of level for Officers and for Members. Like every planner setting, a choice SHALL save as soon as it is made, with no Save button, by sending `PUT guild/raid-access` with both levels and the Guild Raid settings revision the card read (the levels are part of the settings); the saves of this card and of the Raid defaults card go out one after another, and a save keeps the revision it gets back. Choosing `WholeGuild` for Members SHALL ask for confirmation first, saying that every member will see everyone's hits; cancelling SHALL keep the previous choice and save nothing. While a save runs, the controls SHALL be disabled. After it, the card and the caller's guild SHALL show the stored levels without a reload. A 403 `guildVerificationRequired` SHALL refresh the guild, which hides the controls; a 409 `concurrency` SHALL read the settings and the guild again; it and any other failure SHALL show "Couldn't save the change" and put the previous level back.

#### Scenario: Leader lowers Officers

- **GIVEN** a verified Leader of a guild with the default levels
- **WHEN** they choose Officers "Own hits only"
- **THEN** `PUT guild/raid-access` is sent at once with the settings revision, Officer `Own` and Member `OwnAndAggregates`, and the card shows the new level

#### Scenario: Opening the guild to Members asks first

- **GIVEN** a verified Co-Leader
- **WHEN** they choose Members "Whole guild"
- **THEN** a confirmation says every member will see everyone's hits before anything is sent, and cancelling restores "Own hits and guild totals"

#### Scenario: Save fails

- **WHEN** `PUT guild/raid-access` fails with a server error
- **THEN** "Couldn't save the change" shows and the previous level is selected again

#### Scenario: Another leader saved first

- **WHEN** `PUT guild/raid-access` answers 409 `concurrency`
- **THEN** "Couldn't save the change" shows, the previous level is selected again, and the settings and the guild are read again
