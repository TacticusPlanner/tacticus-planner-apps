## ADDED Requirements

### Requirement: The extractor reads the live Guild War

`@workspace/link-extractor` SHALL read the live `guildWar` event of `liveEvents` into a `guildWar` section: the war id, start, end, battlefield level, tokens left, used units, and attacks. The player SHALL be found among their guild's members by the file's player name, and only when exactly one member has it. No player id or name SHALL leave the reader. A file with no live war leaves the section absent.

#### Scenario: Wins from the front line

- **WHEN** the file's enemy front line has four slots beaten by the player
- **THEN** the section holds four won attacks keyed by zone type, half and slot, each with the enemy lineup, buffs and the zone's board

#### Scenario: Player not found

- **WHEN** no guild member has the file's player name
- **THEN** the section holds the tokens and used units and no attacks

### Requirement: Battle log entries are read one by one

The reader SHALL read battle log entries one by one: an entry that is not a finished battle, or that doesn't fit, SHALL be dropped, not the war.

#### Scenario: Another kind of log entry

- **WHEN** the battle log holds an entry of another kind without a zone or lineups
- **THEN** the section is still read, without that entry

### Requirement: Battle log lineups and losses

An attack SHALL take the player's lineup, Machine of War, lost units and time from the file's battle log while the battle is still in it. A logged battle on a slot the player did not beat SHALL be a lost attack keyed by its slot and time.

#### Scenario: A lost battle

- **WHEN** the battle log holds the player's battle on a slot someone else beat
- **THEN** the section holds a lost attack for that slot with the player's lineup

### Requirement: Kills come from the battle log

A defender SHALL be sent as killed only when the attack's battle log shows it alive before the battle and dead after. A defender dead before the logged battle, or dead on a beaten slot whose battle has left the log, SHALL be sent with `killed: null`: the file can't tell who killed it.

#### Scenario: A win after a guildmate's attack

- **WHEN** the player beat a slot where one defender was already dead before their logged battle
- **THEN** that defender is sent with `killed: null` and the others as killed

### Requirement: The war's season and the local war map

The sync SHALL send the section with the season whose map pool holds every board of the war, else the calendar's season at the war's start; with no season it SHALL leave the section out, never guess one. After a sync the war map (both front lines, without player ids or names) SHALL be kept in local storage for the signed-in account only, and SHALL never be sent; a file the API found older than the war's last sync SHALL NOT replace it.

#### Scenario: Season by map pool

- **WHEN** the war's boards are all in season C's pool and not in another season's
- **THEN** the section is sent with season C
