/** The API refused a sync because this profile used up its hourly budget; nothing about the data is wrong. */
export class PlayerDataRateLimitError extends Error {
  readonly retryAfterSeconds?: number

  constructor(retryAfterSeconds?: number) {
    super("Too many player-data sync requests.")
    this.name = "PlayerDataRateLimitError"
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/** The API's issue code when Tacticus refused the profile's API key (revoked, replaced or missing a scope). */
export const tacticusApiKeyForbiddenIssueCode = "tacticusApiKeyForbidden"

/** Tacticus refused the saved API key: retrying won't help until the player saves a new key. */
export class PlayerDataKeyRejectedError extends Error {
  constructor(message = "Tacticus refused the saved API key.") {
    super(message)
    this.name = "PlayerDataKeyRejectedError"
  }
}
