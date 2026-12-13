## Context

See proposal.md for why. The relevant code today, in `apps/web/src/fsd`:

- **Data.** `entities/guild-raid/performance` holds the API functions and `guildRaidPerformanceQueries` (`summary`, `hits`, `tokens`), all under the query key root `guild-raid-performance`.
- **Layout.**
  - `GuildPerformanceLayout` reads the summary once for the URL's season and filter, and passes it to every tab through the `Outlet` context.
  - Its toolbar renders the season `Select` from `summary.seasons`, labelled through `seasonStatuses`.
  - Tokens is "seasonless": the layout greys out Season and Filters there.
- **Hit-level reads.**
  - Damage (the hit table and spread), Performance (the player hit strip) and Your overview (best hits) each read `guildRaidPerformanceQueries.hits`.
  - Loops reads `summary.loops`, and shows `OwnOnlyNote` when it's null.
  - Leaderboard and Damage's best hit read `topHits[].units`. A null `units` means "Team hidden" (privacy).
- **Tokens.** `use-tokens-view` and the tokens table read `guildRaidPerformanceQueries.tokens()`.

The companion API change `guild-raid-season-history` adds:

- `detail` (`Full`, `Summary`, `NotLoaded`) on each `seasons` entry, and `NotLoaded` entries in the list
- `POST guild/raid/seasons/{season}/load`
- 409 `guildRaidSeasonSummarized` on hits
- `topHits` with `units` null on summarised seasons

## Goals / Non-Goals

**Goals:**

- One place decides what a season's detail allows. Each tab asks it, and doesn't re-derive it from nulls.
- Loading a season is one entity-level mutation, used by both the switcher and Tokens.

**Non-Goals:**

- "View full season". That's the next change, which will add an action to the note this change introduces.
- Downloading or importing seasons.

## Decisions

### 1. Season detail in the entity, the note in the page

- `entities/guild-raid/performance` exports `GuildRaidSeasonDetail`, the API enum, through the generated types.
- It also exports `hasHitDetail(detail) => detail === "Full"`.
- `pages/guild-performance/model/season-status.ts` gains `summary` and `notLoaded` statuses, with labels from i18n.
- A `DetailNotKept` component in `ui/performance-states.tsx`, next to `OwnOnlyNote`, renders the shell's note with the season number.

Each tab decides with `hasHitDetail(current season's detail)`. It doesn't infer it from `loops === null`, because Own hits only also nulls `loops`, and the two must show different notes.

### 2. Not requesting hits

The hits query calls in Damage, Performance and Your overview pass `enabled: hasHitDetail(detail)`. The query factory stays as it is.

The current season's detail is `summary.seasons.find((s) => s.season === summary.season)?.detail`. The layout computes it once and passes it in the `Outlet` context as `seasonDetail`.

### 3. The load mutation (entity) and its two callers (page)

- **Entity:** `loadGuildRaidSeason(season)` calls the new endpoint. `useLoadGuildRaidSeason()` wraps it in `useMutation`. On success it invalidates the query key root `guild-raid-performance`, which refreshes the summary, its `seasons` and tokens.
- **Switcher, in the layout:**
  - Choosing a `NotLoaded` value keeps the URL as it is and runs the mutation. A "pending season" state in the layout drives the disabled `Select` item and the body's loading skeleton with "Loading Season N from Tacticus…".
  - On success it navigates to `season = N`.
  - A not-found result shows a sonner toast, invalidates the summary and clears the pending state.
  - Any other error renders the existing `LoadFailure` card, with Retry running the mutation again.
  - A URL `season` that names a `NotLoaded` entry starts the same flow once the summary's `seasons` is known. The layout already reads `latest` first when the URL's season is unknown, so the list is available.
- **Tokens, in the page model:** `useLoadOlderSeasons({ seasons, enabled })` sends one `load-history` request (`useLoadGuildRaidHistory`, in the entity) when Tokens opens.
  - It plans once, from the seasons listed on opening: the newest `NotLoaded` seasons, up to 12 minus the stored count. Those are the placeholders while the request runs.
  - The mutation's invalidation refetches tokens before it settles, so the placeholders give way to the real columns without a gap.
  - It exposes `{ pending: number[], failed, retry }`. `failed` is set by a failed request (a 429 included) or an answer with `failedAt`; `retry` sends the request again.

  The tokens table and cards take `pending` and render placeholder columns or bars.

_Changed during apply:_ a first version loaded each season with its own request, one at a time, so each column filled in as it loaded. On the local stack a new guild's first visit ran into the API's own rate limit (10 loads a minute per profile) and stopped with "Couldn't load older seasons". The single request costs one rate-limit permit, and Tacticus is called once per season either way. Columns now appear together when the request answers, after about a second per season.

### 4. Teams and loops of a summarised season

The API keeps each player's best hit with its team, the best teams and the loops for every season, so Damage's best hit, Leaderboard's rows, comps and Loops read a summarised season as a full one. `units === null` still means "Team hidden" (privacy) only.

_Changed during apply:_ a first version showed "Team not kept" on summarised best hits and the note on Loops, because the API then kept no teams or loops for those seasons. The API now keeps them (its design decision 7), so those states were removed.

### 5. Copy for Discord from the summary

On a `Summary` season, Your overview's Copy builds its per-rarity lines from the caller's `players[].enemies`, grouped by the enemy's difficulty, with the formulas in the spec. On a `Full` season it keeps today's hits-based lines. One function, `copyLinesFromFigures`, holds the summary path and is unit-tested with the spec's worked example.

### 6. Desktop and mobile

- **The note:**
  - On desktop, Damage puts it inside the detail card, below the best-hit row.
  - On mobile, it replaces the stacked spread and hit cards. Its `data-testid` is `gp-detail-not-kept` on both.
- **Tokens placeholders:** columns on desktop, spark-bar slots on mobile.
- **Tour:** the season step's content changes. The target (`gp-season`) is the same on both layouts.

## Risks / Trade-offs

- **A deep-linked URL to a `NotLoaded` season triggers a Tacticus read on page load.** → The read happens once per guild and season, the API deduplicates and rate-limits it, and after that the season is stored.
- **A new guild's first Tokens visit sends up to 10 loads in a row.** → They're sequential, each is one upstream call, and the table fills in as each finishes.
- **The deployed web before this change would list `NotLoaded` seasons as empty seasons.** → Both changes ship in one release with the API. `api.ref` pins the companion commit.

## Migration Plan

Ship together with the 6b web (#1063) and the companion API change. There's no data migration on the web.
