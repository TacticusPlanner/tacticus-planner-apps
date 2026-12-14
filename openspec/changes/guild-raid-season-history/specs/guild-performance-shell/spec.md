## MODIFIED Requirements

### Requirement: The season switcher lists every stored season

The switcher SHALL list the summary's `seasons`, newest first. Each is labelled by its state:

| Season               | Label                     |
| -------------------- | ------------------------- |
| not final            | "Season 114 · Live"       |
| final, detail `Full` | "Season 113 · Final"      |
| detail `Summary`     | "Season 110 · Summary"    |
| detail `NotLoaded`   | "Season 109 · Not loaded" |

On first visit without `season`, the page SHALL read `latest` and show the season it answered for. Choosing a stored season SHALL set `season` and keep the filters. Choosing a not-loaded season SHALL load it first (see "A not-loaded season loads when chosen").

#### Scenario: Two seasons

- **GIVEN** stored seasons 114 (live) and 113 (final)
- **WHEN** a member opens the switcher
- **THEN** it lists "Season 114 · Live" then "Season 113 · Final", with 114 selected

#### Scenario: Summarised and loadable seasons

- **GIVEN** live season 115, full season 114, summarised season 113 and loadable seasons 112 and 111
- **WHEN** a member opens the switcher
- **THEN** it lists "Season 115 · Live", "Season 114 · Final", "Season 113 · Summary", "Season 112 · Not loaded" and "Season 111 · Not loaded"

## ADDED Requirements

### Requirement: A not-loaded season loads when chosen

Choosing a not-loaded season SHALL send the load request for it. While it runs, the switcher SHALL show that season as selected and disabled, and the tab body SHALL show the tab's loading skeleton with "Loading Season 112 from Tacticus…".

The outcomes:

| Outcome                   | Result                                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Success                   | `season` is set to it with the filters kept, and the summary is read again                                                              |
| `guildRaidSeasonNotFound` | A toast reads "Season 112 isn't available from Tacticus anymore". The previous season stays selected and the season list is read again. |
| Any other failure         | The body shows the load-failure card "Couldn't load Season 112" with Retry, which sends the load again. The switcher stays usable.      |

A not-loaded season SHALL NOT be written to the URL before it loads. A `season` in the URL that names a not-loaded season SHALL load it as if chosen.

#### Scenario: Loading an older season

- **GIVEN** season 112 listed as not loaded
- **WHEN** a member chooses it
- **THEN** the body shows "Loading Season 112 from Tacticus…", and then the page opens season 112, now labelled "Season 112 · Summary"

#### Scenario: A season no longer served

- **WHEN** a member chooses season 104 and the load answers `guildRaidSeasonNotFound`
- **THEN** a toast reads "Season 104 isn't available from Tacticus anymore", the previous season stays open, and 104 is no longer listed after the list is read again

### Requirement: A summarised season says what isn't kept

On a season with detail `Summary`, a part of a tab that needs the list of individual hits SHALL show a dashed note in its place, with the title "Detail isn't kept for Season 110". The body reads: "Every season keeps its totals, averages, PI, best hits with their teams, best teams and loops. The list of individual hits is kept for the two newest seasons." The parts are named in each tab's requirements.

Everything else on the tab SHALL show as for a full season. The page SHALL NOT request hits for a summarised season.

#### Scenario: No hits request

- **GIVEN** season 110 with detail `Summary`
- **WHEN** a member opens Damage, Performance or Your overview on it
- **THEN** no hits request is sent

### Requirement: The season switcher tour step explains summaries

The shell's season step SHALL add to its content: "Older seasons are kept as summaries: totals, averages, PI, best hits and teams, and loops, without the list of individual hits. Seasons marked Not loaded are fetched from Tacticus when you open them."

#### Scenario: Replaying the tour

- **WHEN** a member replays the tour on any tab
- **THEN** the season step mentions summaries and Not loaded seasons
