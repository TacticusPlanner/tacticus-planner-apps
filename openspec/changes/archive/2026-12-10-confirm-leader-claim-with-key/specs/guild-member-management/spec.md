## MODIFIED Requirements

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

## ADDED Requirements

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
