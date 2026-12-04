## MODIFIED Requirements

### Requirement: A refused guild delete explains why and that nothing was deleted

The delete-guild dialog SHALL map each refusal of `DELETE guild` to a translated message that also says nothing was deleted: 403 `guildVerificationRequired` (the caller is not a confirmed leader yet), 403 `forbidden` (no Tacticus user id, or no longer Leader or Co-Leader in Tacticus), 400 `validation` (Tacticus rejected the stored guild token), 503 `upstreamUnavailable`, 409 `concurrency` and 429 `rateLimited`. Any other failure keeps the server's text. The dialog stays open.

#### Scenario: Tacticus is down

- **WHEN** the user confirms the delete and the response is 503 `upstreamUnavailable`
- **THEN** the dialog stays open with the translated "Tacticus is unavailable, nothing was deleted" message

#### Scenario: Unconfirmed leader

- **WHEN** the user confirms the delete and the response is 403 `guildVerificationRequired`
- **THEN** the dialog stays open and says a confirmed leader must confirm them first and nothing was deleted

## ADDED Requirements

### Requirement: A refused key replacement names the confirmation it needs

A 403 `guildVerificationRequired` from registering or replacing the guild key SHALL read as a translated message that a confirmed Leader or Co-Leader must confirm the caller first and that the stored key was not changed. The typed key SHALL stay in the form.

#### Scenario: Unconfirmed Co-Leader replaces the key

- **WHEN** replacing the key returns 403 `guildVerificationRequired`
- **THEN** the translated message shows and the typed key is kept
