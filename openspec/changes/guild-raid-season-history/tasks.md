## 1. Contract and entity

- [x] 1.1 Pull the companion API's OpenAPI document (`pnpm api:pull --local` while it's unmerged, then the pushed commit) so `schema.d.ts` carries `detail`, the load endpoint and the 409. Verify that `pnpm typecheck` passes.
- [x] 1.2 Add `loadGuildRaidSeason`, `useLoadGuildRaidSeason` (invalidating `guild-raid-performance`), `GuildRaidSeasonDetail` and `hasHitDetail` to `entities/guild-raid/performance` and its public index. Verify with query tests: success invalidates the summary and tokens keys, and a 404 surfaces `guildRaidSeasonNotFound`.

## 2. Season switcher and loading

- [x] 2.1 Extend `seasonStatuses` with `summary` and `notLoaded`, and label the switcher items. Verify with `season-status.test.ts` and the layout test for "Summarised and loadable seasons".
- [x] 2.2 Add the pending-season flow to the layout: choosing a `NotLoaded` season, the loading body, success navigating, the not-found toast, the failure card with Retry, and a URL season that names a not-loaded one. Pass `seasonDetail` in the `Outlet` context. Verify with `guild-performance.test.tsx` cases for "Loading an older season", "A season no longer served", a 503 with Retry, and the deep link.

## 3. Detail-not-kept parts

- [x] 3.1 Add `DetailNotKept` (`data-testid="gp-detail-not-kept"`). Gate the hits queries in Damage, Performance and Your overview with `enabled: hasHitDetail(seasonDetail)`. Verify the "No hits request" scenario with the fake API's request log.
- [x] 3.2 Damage: show the note in place of the spread, the hit table and the hit filters, and the best-hit row with its team, on desktop and mobile. Verify "A summarised season's best hit" in a Damage test.
- [x] 3.3 Performance: replace the player's hit strip with the note. Verify "One player on a summarised season".
- [x] 3.4 Your overview: replace "Your best hits" and its link with the note, and add `copyLinesFromFigures` for Copy on summarised seasons. Verify with a unit test of the spec's worked example ("Legendary: 12 hits · average 1.33M · best 2.88M (Magnus)") and a tab test that Copy stays enabled.
- [x] 3.5 Leaderboard: show each row's team on summarised seasons, and the line saying each card keeps every player's highest hit on a boss or prime. Verify "A summarised card", and that a full season has no such line.
- [x] 3.6 Loops: show the kept loops on summarised seasons, without the note. Verify "Loops of an old season", and that Own hits only still shows its note on a full season.

## 4. Tokens history

- [x] 4.1 Add `useLoadGuildRaidHistory` to the entity and `useLoadOlderSeasons` to the page model: one `load-history` request on opening, the planned seasons as `pending` while it runs, `failed` on a failed request or an answer with `failedAt`, and Retry. Verify with hook tests for the planned seasons and one request, no request with 12 stored or nothing listed, a reported failure with Retry, and a failed request.
- [x] 4.2 Render placeholder columns (desktop) and spark-bar slots (mobile) for pending seasons, and the inline "Couldn't load older seasons" line with Retry. Verify "A newly registered guild opens Tokens", "Loading fails" and "Nothing to load" in `tokens-tab.test.tsx`, on desktop and mobile.

## 5. Copy and tour

- [x] 5.1 Add the new `guildPerformance` keys (the switcher labels, the loading line, the toast, the note's title and body, the Leaderboard summary line, the Tokens loading and failure lines) to en, de, es and fr with real translations. Verify that `guild-performance-translations.test.ts` passes.
- [x] 5.2 Update the season step's tour content in en, de, es and fr. Verify with `guild-performance.tutorial.test.tsx` that the step's content mentions summaries, on desktop and mobile.

## 6. Checks

- [x] 6.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint` (including knip), `pnpm lint:fsd` and `git diff --check`. Verify that all pass.
- [ ] 6.2 Against the local stack with the companion API and a real guild key, check these on desktop and mobile:
  - Tokens loads older seasons, and the switcher lists Summary and Not loaded seasons.
  - Choosing a not-loaded season loads and opens it.
  - Damage, Performance, Your overview, Leaderboard and Loops show the summarised-season states.
  - The tour's season step reads correctly.
