## MODIFIED Requirements

### Requirement: A refused key replacement names the confirmation it needs

A 403 `guildVerificationRequired` from registering or replacing the guild key SHALL read as a translated message that a confirmed Leader or Co-Leader must confirm the caller first, in Guild › Settings › General › Players, and that the stored key was not changed. When replacing the key of a guild with confirmed leaders, the message SHALL name them as the notice does. The typed key SHALL stay in the form.

#### Scenario: Unconfirmed Co-Leader replaces the key

- **WHEN** replacing the key returns 403 `guildVerificationRequired`
- **THEN** the translated message shows and the typed key is kept

#### Scenario: Refusal names the confirmed leader

- **GIVEN** a guild whose confirmed Leader is "Bob"
- **WHEN** a pending Co-Leader's key replacement returns 403 `guildVerificationRequired`
- **THEN** the message asks them to ask Bob to confirm them
