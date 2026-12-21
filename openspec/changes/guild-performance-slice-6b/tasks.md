## 1. Contract

- [x] 1.1 Pull the companion API change `guild-performance-slice-6b` with `api:pull --local`. Verify that `apps/web/openapi/api.json` and the generated schema carry `GET guild/raid/tokens`, `startsAt` and `endsAt` on seasons, `tokens` on the Raid settings and `guildRaidTokens` on the user settings, and that `pnpm typecheck` passes.

## 2. Entities

- [x] 2.1 `guild-raid/setting`: add `tokens` to `BUILT_PAGES` (after `performance`) and `pagePath`, add `SEASONLESS_PAGES`, make `useSaveGuildRaidSettings` send `tokens`, and add `fitTokenBands`. Verify with unit tests for the landing scenarios "Officer with Tokens set" and "Tokens set but hidden from Members", and for `fitTokenBands` on "Lowering the tokens pulls the bands down".
- [x] 2.2 `guild-raid/performance`: add `getGuildRaidTokens` and `guildRaidPerformanceQueries.tokens()`, invalidated by the toolbar refresh. Verify with a query-key test and the refresh invalidation test.
- [x] 2.3 `planning-setting`: add `guildRaidTokens` to the type and save payload, defaulting when absent. (`useTokensView` saves through `usePlanningSettings`, as `useRaidReadinessShare` does, so `usePlanningSettingsEditor` stays internal.) Verify with an API test for a response without the field, and with `pnpm lint:fsd`.

## 3. Shell

- [x] 3.1 Serve `/guild/raid/tokens` in `route.tsx`. For seasonless pages, the layout disables Season and Filters, shows the caption, skips `NoHitsInSeason` and leaves the URL keys alone. Verify with layout tests for "From Damage to Tokens and back" and for a season with no hits on Tokens.

## 4. Tokens page

- [x] 4.1 Add `model/tokens-view.ts` (columns, cells, bands, pro-rating, gradient, Avg, guild row, legend, sort) and `effectiveTokenBands`. Verify with unit tests for the spec's worked example, "Sort by a season", "Thresholds", "Equal thresholds", "Day 9 of 13", "Last play day", "Live season without dates" and the gradient ramp.
- [x] 4.2 Add `useTokensView()` for Color by and personal bands, with optimistic state and a revert toast. Verify with hook tests for "Member tightens their own bands", "Personal bands not allowed" and a failed save.
- [x] 4.3 Build the desktop page: the settings bar, the Tokens and Bombs tables with a sticky label column, hatching, the live column's dashed outline and tooltip, header sorting, the guild row, per-cell `aria-label`s and capture buttons. Verify with component tests for the worked example's rendered values and the tooltip text.
- [x] 4.4 Build the mobile page: the sort select, cards with six spark-bars, latest, avg and bombs, and "Show all N players" / "Show the first 8". Verify with component tests under `useIsMobile()` true.
- [x] 4.5 Handle the levels and states: Whole guild, own row with the guild row, unconfirmed, no row of their own, loading skeleton, failure with Retry, empty seasons, and 403 `guildRaidPageHidden` refetching settings. Verify with component tests per state.
- [x] 4.6 Add the Tokens tour steps (`gp-settings`, `tokens-table`, `tokens-bombs` on desktop; `gp-settings`, `tokens-cards` on mobile) in `guild-performance.tutorial.ts`, with `tour.*` keys in en, de, es and fr. Verify by extending `guild-performance.tutorial.test.tsx` for both forms.
- [x] 4.7 Changed after manual testing: leave former players out of the table and cards (the Guild average row still counts them), mark the live column with one solid left edge from its header through the Guild average row instead of a dashed outline on each cell, highlight the hovered row and column, and make the whole cell the tooltip trigger, shown above the cell. Verify with a `tokens-view.test.ts` case for "A former player" and `tokens-tab.test.tsx` cases for the worked example, the edge, the column highlight and the tooltip.

## 5. Guild Settings › Tokens

- [x] 5.1 Add the `tokens` category, listed for confirmed Leaders and Co-Leaders only, with `GuildSettingsTokens` redirecting anyone else to General. Verify with route tests for "Opening the raid settings" (unchanged) and "A Member opens the Tokens category".
- [x] 5.2 Add `GuildRaidTokensCard` (tokens per season, colour bands, personal-bands switch, last change, conflict), saved through `useSaveGuildRaidSettings`. Verify with component tests for "Leader switches to per-day tokens", "Three tokens a day" and "Lowering the tokens pulls the bands down".
- [x] 5.3 Add the Tokens category tour (`guild-raid-tokens-per-season`, `guild-raid-tokens-bands`, `guild-raid-tokens-personal`) in `guild.tutorial.ts`, with `tour.*` keys in all four locales. Verify with `guild.tutorial.test.tsx` on desktop and mobile.

## 6. Your overview

- [x] 6.1 Show the season line (live day, final dates, or the plain season), sharing the N and M helper with Tokens. Verify with unit tests for "Live season day" and "Final season dates" (en-US) and a null-dates case.

## 7. Copy

- [x] 7.1 Add every new string to `guildPerformance` (the Tokens page, the caption, the season line) and `common` (the nav label, the settings category and card), with real de, es and fr translations at the quality of the sibling keys. Verify that the locale key-parity test passes and that no de, es or fr value equals its English source, except proper nouns and numbers.

## 8. Gates

- [x] 8.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd` and `git diff --check`, and verify that all pass.

## 9. Desktop verification (≥ 768px, full local stack through Aspire)

Data states needed:

- A guild with at least 3 stored seasons, including a live one with dates.
- A current member with no hit in the live season.
- A former player with hits in an older season.
- Accounts for a confirmed Leader, a Member, an unconfirmed Member, and an Officer at Own hits only.

Create these as reversible local fixtures per `tp-manual-ui-verification` if the local DB lacks them.

- [ ] 9.1 As a Leader, check Tokens: every row, hatched cells, no former players, the live column's left edge and tooltip with the right day, the row and column hover, header sorting in both tables, the Avg and the guild row, and Gradient mode.
  - Checked 2026-12-21, except that the local guild has no former player with older hits (covered by `tokens-view.test.ts`).
- [x] 9.2 Check the Settings dialog: a personal band change saves and survives a reload, "Use the guild's bands" clears it, equal bands drop amber from cells and legend, and with personal bands disallowed the steppers are disabled.
- [ ] 9.3 Check the levels: a Member sees their row and the guild row, an unconfirmed Member sees the banner and the guild row, and Own hits only matches the Member.
  - Checked 2026-12-21 for a Member and an Officer at Own hits only. Open: the unconfirmed Member (covered by `tokens-tab.test.tsx`).
- [ ] 9.4 Hide Tokens from Members in Guild Settings › Raid. A Member loses the nav item, `/guild/raid/tokens` redirects, and a direct API read answers 403.
  - Checked 2026-12-21: the nav item is gone and the URL redirects. Open: the direct API read (covered by the API's `NoAccessAndAHiddenPageAnswer403`).
- [x] 9.5 In Guild Settings › Tokens as a Leader: switch modes, change the bands and the personal switch, and see Tokens follow. As a Member, the category is absent.
- [x] 9.6 Play the tours: Guild Raid on Tokens, and Guild Settings on Tokens.
- [x] 9.7 Check Your overview's season line on the live and a final season. Check the light theme contrast on Tokens' bands and hatch.

## 10. Mobile verification (< 768px via a same-origin 390px iframe)

- [ ] 10.1 As a Leader, check Tokens' cards, the sort select, spark-bars (the live bar dashed, hatched seasons), and "Show all N players" / "Show the first 8", with no horizontal scrolling.
  - Checked 2026-12-21, except changing the sort select (covered by `tokens-tab.test.tsx`).
- [x] 10.2 Check the Settings sheet and a personal band change.
- [x] 10.3 Check that the Guild Settings › Tokens card reflows, and that the tabs scroll sideways.
  - All four tabs fit at 390px, so there was nothing to scroll.
- [x] 10.4 Play the tours: Guild Raid on Tokens (settings, cards), and Guild Settings on Tokens.
