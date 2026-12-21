## Why

Guild leaders can't see who used their raid tokens and bombs each season, or who is leaving tokens unused while the season is still running. Slice 6b (apps #927, parent #925) adds the Tokens page and its settings from the "Guild Performance V2 — build handout", and turns on Your overview's season day count, which waited on season dates.

## What Changes

- **Tokens** at `/guild/raid/tokens`:
  - **Settings:** Colour by (Thresholds · Gradient), Full spend at and Warn below in the page's Settings dialog, with the legend on the page.
  - **Tokens heat table:** a sticky player column, one column per season (oldest left, the live season last and tagged "Live"), and Avg.
  - **Bombs table:** the same grid, uncoloured.
  - **Cells:** coloured by band, and hatched where no hit is recorded.
  - **Live season:** coloured against thresholds pro-rated to the day of the season, with a solid left edge on its column and a "X so far · on day N of M full spend would be T" tooltip.
  - **Equal thresholds:** when both thresholds are equal, the amber band leaves the cells and the legend.
  - **Mobile:** one card per player with spark-bars and a sort select.
  - **Shell:** Tokens ignores the shell's season and filters, and says so.
- **By level:** Whole guild sees every row. Below that, the caller sees their own row and a "Guild average" row; an unconfirmed member sees the guild average with the banner.
- **Personal view:** Colour by and the caller's own bands are saved to their user settings. The bands apply only while the guild allows personal bands; otherwise the steppers show the guild's bands, read-only.
- **Guild Settings › Tokens:** a new category for confirmed Leaders and Co-Leaders.
  - Tokens per season: Fixed (default 28) or From season length (tokens per day × 14 days of tokens, since tokens keep regenerating on the break day between seasons).
  - Colour bands: default 26 / 23.
  - "Let people change bands for themselves".
  - Each field saves as it changes, like the Raid cards.
- **Page access:** Tokens joins the built pages after Performance. It gets a row in "Who sees each page" (shown by default), and a hidden Tokens leaves the nav and redirects like any hidden page.
- **Your overview:** the Your season card reads "Season 115 · day 9 of 13" for the live season, and shows a final season's dates.
- **Tour and copy:** tour steps for Tokens and for the Tokens settings category, with every string in en, de, es and fr.

## Capabilities

### New Capabilities

- `guild-performance-tokens`: the Tokens page.

### Modified Capabilities

- `guild-performance-shell`: the route serves `tokens`; a page that ignores the season and filters disables those controls and says why.
- `guild-raid-settings`: Guild Settings gains the Tokens category. The landing and "Who sees each page" include Tokens.
- `guild-performance-your-overview`: Your season shows the season's day or dates. This capability arrives with `guild-performance-slice-6a`, which archives first.

## Impact

- **Page slice `pages/guild-performance`:** the Tokens tab, its view-model and tests, the route, and tour steps. The toolbar learns that some pages ignore the season and filters.
- **Page slice `pages/guild`:** the Tokens settings category and its tour.
- **Entities:**
  - `guild-raid/setting`: `BUILT_PAGES` and `pagePath` gain `tokens`, and the save sends `tokens`.
  - `guild-raid/performance`: the tokens read and its query keys.
  - `planning-setting`: user settings carry `guildRaidTokens`.
- **i18n:** keys in `guildPerformance` and `common`, in all four locales.
- **API:** the companion `tacticus-planner-api` change `guild-performance-slice-6b`, applied first. It adds `GET guild/raid/tokens`, season `startsAt`/`endsAt`, `tokens` on the Raid settings, and `guildRaidTokens` on the user settings. `api.ref` stays `local` until it merges.
- **Base:** stacked on `guild-performance-slice-6a` (apps #1058), and rebased onto `main` after it merges.
