## Why

The companion API change `guild-raid-season-history` (tacticus-planner-api) keeps only a guild's two newest seasons in full. Older seasons become per-player, per-enemy summaries, and past seasons the guild never stored can be loaded from Tacticus as summaries. The web has to show that: list seasons that can be loaded and load them when opened, fill Tokens's history, and say plainly which parts of a summarised season are no longer kept, instead of showing empty hit lists or errors. Slice 6b (Tokens) ships with it.

## What Changes

- **Season switcher:** lists every season the summary's `seasons` gives:
  - "Season 113 · Final" for a full season
  - "Season 110 · Summary" for a summarised one
  - "Season 109 · Not loaded" for one that can be loaded

  Choosing a not-loaded season loads it (`POST guild/raid/seasons/{season}/load`) with a loading state, then opens it. A season Tacticus no longer serves says so and leaves the list.

- **Tokens loads its history:** on opening, Tokens sends one `POST guild/raid/seasons/load-history` request, in which the API loads the newest not-loaded seasons until the guild stores 12 or none are left. Placeholder columns show while it runs. A failure shows one inline "Couldn't load older seasons" with Retry, and the rest of the table stays usable.
- **"Detail isn't kept" in place of hit-level parts** on a summarised season. Totals, averages, PI, per-boss figures, best hits with their teams, and loops still show, from the summary. These parts show a dashed note instead:
  - the Damage spread and hit table
  - Performance's hit strip
  - Your overview's "Your best hits"
- **Teams and loops are kept for old seasons:** best hits keep their team, and Loops shows the season's kept loops, as on a full season.
- **No hits read for summarised seasons:** the web does not request hits for a `Summary` season (the API answers 409).
- **Tour:** the season switcher step explains Summary and Not loaded.
- **Copy:** new copy in `guildPerformance` (en, de, es, fr) and the tour namespace.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `guild-performance-shell`: the switcher lists summarised and loadable seasons, loads on choice, and shows the detail-not-kept note; the season switcher tour step.
- `guild-performance-damage`: the spread and hit table on a summarised season; the best hit keeps its team.
- `guild-performance-performance`: the hit strip on a summarised season.
- `guild-performance-your-overview`: "Your best hits" on a summarised season.
- `guild-performance-leaderboard`: rows on a summarised season.
- `guild-performance-loops`: Loops on a summarised season.
- `guild-performance-tokens`: Tokens loads older seasons. This capability is introduced by `guild-performance-slice-6b`.

## Impact

- **Code:**
  - the `entities/guild-raid/performance` API and queries (load mutation, `detail` on seasons)
  - `pages/guild-performance`: layout and switcher, Damage, Performance, Your overview, Leaderboard, Loops, Tokens, tutorial
- **API contract:** pins `api.ref` to the companion API commit. `detail` and the load endpoint are new in `schema.d.ts`.
- **Locales:** `guildPerformance` and tour keys in en, de, es and fr.
- **Companion:** tacticus-planner-api `guild-raid-season-history`, which applies first.
- **Follow-up:** `guild-raid-full-season-view` adds a "View full season" action to the detail-not-kept notes.
- **Base:** stacked on `guild-performance-slice-6b` (apps #1063), and ships with it.
