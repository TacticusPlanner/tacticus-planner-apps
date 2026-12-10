## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Waiting callers learn who confirms them

When the guild has confirmed leaders (`confirmedLeaderMemberIds`), the pending and rejected notices SHALL name them, by their display labels joined with "or" in the app language, and say they confirm the caller in Guild › Settings › General › Players. Without one, a pending Leader or Co-Leader SHALL read that storing a working key confirms them, with a link to `/guild/settings/general`, and an Officer or Member that the first leader is confirmed by storing a working key.

#### Scenario: Waiting Co-Leader with a confirmed Leader

- **GIVEN** a pending Co-Leader in a guild whose confirmed Leader is "Bob"
- **WHEN** they open `/guild`
- **THEN** the notice asks them to ask Bob to confirm them in Guild › Settings › General › Players

#### Scenario: Waiting Co-Leader without a confirmed leader

- **GIVEN** a pending Co-Leader in a guild with no confirmed leader
- **WHEN** they open `/guild`
- **THEN** the notice says storing a working key confirms them and links to `/guild/settings/general`
