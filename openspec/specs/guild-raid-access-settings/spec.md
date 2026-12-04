# guild-raid-access-settings Specification

## Purpose

Lets confirmed guild leaders set how much of the guild's raid hits Officers and Members may read, shows every member what they get, and lets each player keep their raid readiness from the guild.

## Requirements

### Requirement: Guild Settings shows the raid access levels

`/guild/settings` SHALL show a Raid access card to every caller linked to the registered guild. It SHALL show the guild's Officer and Member levels, that Leaders and Co-Leaders always see the whole guild, and the caller's own `callerRaidAccess` in words. For `GuildAggregates` it SHALL say the caller sees guild totals until a leader confirms them; for `None` after a rejected claim, that they see nothing until a leader confirms them.

Levels SHALL be named: `None` "No access", `Own` "Own hits only", `OwnAndAggregates` "Own hits and guild totals", `WholeGuild` "Whole guild".

#### Scenario: Plain member reads the levels

- **GIVEN** a verified Member of a guild with the default levels
- **WHEN** they open `/guild/settings`
- **THEN** the card shows Officers "Whole guild", Members "Own hits and guild totals" and their access "Own hits and guild totals", with no way to change them

#### Scenario: Waiting for confirmation

- **GIVEN** a Member with a pending claim
- **WHEN** they open `/guild/settings`
- **THEN** the card says they see guild totals until a leader confirms them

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

### Requirement: Each player can keep their raid readiness private

Guild Settings SHALL show every linked member a Raid readiness switch, "Share my raid tokens and bomb readiness with my guild". It SHALL be on while the account's preferences lack `GuildRaidHideReadiness`, and turning it off SHALL save that preference with the account's other settings. While the settings load, the switch SHALL be disabled; when they fail to load, it SHALL show an error with retry and stay disabled. A failed save SHALL show an error and put the switch back. The card SHALL say that the guild will see readiness in a later Guild Performance update.

#### Scenario: Default is shared

- **GIVEN** an account that never changed the switch
- **WHEN** they open `/guild/settings`
- **THEN** the switch is on

#### Scenario: Opting out

- **WHEN** the player turns the switch off
- **THEN** the settings are saved with `GuildRaidHideReadiness` in `preferences`, and the switch stays off after a reload

#### Scenario: Settings fail to load

- **WHEN** the account settings cannot be read
- **THEN** the switch is disabled and an error with retry shows

### Requirement: The Guild Settings tour covers the new parts

The Guild Settings tour SHALL add a step for the Raid access card and one for the Raid readiness switch, on desktop and mobile, with text in every supported locale.

#### Scenario: Tour on mobile

- **WHEN** a member starts the Guild Settings tour below 768px
- **THEN** it includes the Raid access and Raid readiness steps
