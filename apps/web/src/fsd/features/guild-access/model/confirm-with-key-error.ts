import type { TFunction } from "i18next"

import { ApiError, apiIssue } from "@/shared/api"

/**
 * What a failed key confirmation says: a rejected claim is explained in the app language, other API errors keep
 * the server's text.
 */
export function confirmWithKeyErrorMessage(
  error: Error | null,
  t: TFunction
): string | null {
  if (!error) return null
  if (apiIssue(error, "guildClaimRejected")) {
    return t("guild.settings.confirmWithKey.rejected")
  }
  return error instanceof ApiError
    ? error.message
    : t("guild.settings.apiKey.genericError")
}
