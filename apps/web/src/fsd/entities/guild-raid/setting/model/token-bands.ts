import type { GuildRaidTokens } from "../api/guild-raid-settings.api"

/** The days of tokens a season gets when the catalog cannot place seasons: its 13 play days and the break day
 *  before it. */
export const DEFAULT_TOKEN_DAYS = 14

/** The API's defaults: 28 a season (2 a day over 14 days of tokens), full spend at 26, warn below 23. */
export const DEFAULT_GUILD_TOKENS: GuildRaidTokens = {
  mode: "Fixed",
  perSeason: 28,
  perDay: 2,
  fullSpendAt: 26,
  warnBelow: 23,
  allowPersonalBands: true,
}

/** The guild's tokens setting applied to a season of `tokenDays`: `perSeason` when Fixed, `perDay` × days when
 *  From season length, falling back to `perSeason` when the days are unknown (as the API does). */
export function tokensPerSeason(
  tokens: Pick<GuildRaidTokens, "mode" | "perSeason" | "perDay">,
  tokenDays: number | null | undefined
): number {
  return tokens.mode === "PerDay" && tokenDays != null
    ? tokens.perDay * tokenDays
    : tokens.perSeason
}

/**
 * `tokens` with its bands pulled into range: Full spend at never past the season's tokens, and Warn below never past
 * Full spend at. Every save goes through it, so the client never sends bands the API refuses.
 */
export function fitTokenBands(
  tokens: GuildRaidTokens,
  tokenDays: number | null | undefined
): GuildRaidTokens {
  const max = tokensPerSeason(tokens, tokenDays)
  const fullSpendAt = Math.max(0, Math.min(tokens.fullSpendAt, max))
  const warnBelow = Math.max(0, Math.min(tokens.warnBelow, fullSpendAt))
  return fullSpendAt === tokens.fullSpendAt && warnBelow === tokens.warnBelow
    ? tokens
    : { ...tokens, fullSpendAt, warnBelow }
}
