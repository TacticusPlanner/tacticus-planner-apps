# Proposal

Apps half of the paired change `fix-guild-raid-automatic-pick` (companion: `tacticus-planner-api`, same name), for the first half of tacticus-planner-api#307. The API half applies first; this half reads fields the summary already returns, so it also works against the current API.

## Why

The API's automatic boss pick now takes the five highest sets the guild hit, and a season without hits gets no pick at all instead of the catalog's loop. Without a matching state, such a season (for example one that has just started) still opens empty tabs with no explanation.

## What Changes

- A new shared state, "No hits in season N yet", shown when the summary's `availableBosses` is empty. It tells the user hits appear once the guild attacks and the data is refreshed, and that another season can be picked in the toolbar.
- It takes precedence over "No bosses picked" and "Empty filter", since picking bosses cannot help in a season without hits.
- The default-view line names the automatic pick "the 5 highest bosses hit" instead of "loop bosses".
- From first feedback: the season switcher showed two seasons as live. An ended season stays not final until the API reads it once more, which can take hours. Only the newest season is now "Live"; an older one that is not final reads "Ended".
- From first feedback: the "N picks" chip had no tooltip. It now lists every pick on hover and focus, and its accessible name names them.
- Strings in en, de, es and fr.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `guild-performance-shell`: "Every tab handles the shared states" gains the No hits in the season row and its precedence; "The season switcher lists every stored season" gains Ended; "The filter picks boss × rarity pairs" gets the new default-view wording and the counted chip's tooltip.

## Impact

- `apps/web/src/fsd/pages/guild-performance/ui/performance-states.tsx` (`NoHitsInSeason`) and `guild-performance-layout.tsx` (the new branch).
- `guild-performance-layout.tsx` (the season labels) and `filters/filter-summary.tsx` (the chip tooltip).
- `apps/web/public/locales/{en,de,es,fr}/guildPerformance.json`: `state.noHits.*`, `toolbar.seasonEnded`, and new wording for `summary.parts.loop`.
- Tests: `guild-performance.test.tsx` (a season without hits, the Ended label) and `filter-summary.test.tsx` (the chip tooltip).
- No API client or contract change.
