import type { TFunction } from "i18next"

import { ApiError, apiIssue } from "@/shared/api"

/**
 * What a failed key replacement says: a refusal for an unconfirmed caller names the confirmed leaders who can
 * confirm them, when the guild has any; other API errors keep the server's text.
 */
export function replaceKeyErrorMessage(
  error: Error | null,
  leaderNames: string | null,
  t: TFunction
): string | null {
  if (!error) return null
  if (apiIssue(error, "guildVerificationRequired")) {
    return leaderNames
      ? t("guild.settings.apiKey.verificationRequiredAsk", {
          names: leaderNames,
        })
      : t("guild.settings.apiKey.verificationRequired")
  }
  return error instanceof ApiError
    ? error.message
    : t("guild.settings.apiKey.genericError")
}
