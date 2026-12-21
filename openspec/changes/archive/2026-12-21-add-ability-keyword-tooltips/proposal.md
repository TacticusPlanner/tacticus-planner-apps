## Why

Ability, relic and trait text in the Library highlights game terms (Suppressed, Overkilled, Blast Damage…) that a
player has to already know, or look up in the game, to understand the ability. The game's own text describes almost
all of them in our four languages, and the planner does not use it.

## What Changes

- Explained terms in Library rules text get a dotted underline and open the game's description on hover, keyboard
  focus or tap.
- A generated `gameKeywords` game-text namespace (en, de, es, fr) holds those descriptions with their values filled:
  pierce ratio per damage type, factions per alliance, shared effect values.
- Plain stats, numbers, and unit and faction names keep today's look, as does a term the game does not describe.
- Terms inside a description are coloured but open nothing.
- The generator and the test suite fail when a game update adds a highlighted term that is neither described nor
  listed as having no description.
- Stats by rank: a chart's heading keeps a fixed two-line height, so hovering a rank no longer wraps it and moves
  the chart.
- Chart grid lines (the comparison radar, rank and ability charts) and the comparison's 50% mark are easier to see
  in both themes.

## Capabilities

### New Capabilities

- `ability-keyword-tooltips`: which highlighted terms in rules text are explained, what the explanation says, how it
  opens on each device, and how coverage survives a game data update.

### Modified Capabilities

- `character-unit-details`: Stats by rank shows "yours" and "above the cap" as a note beside the stat, not after the
  value.

`ability-rules-text` keeps its requirements: the rules text itself, its files and its loading do not change.

## Impact

- Apps only; no API change.
- `apps/web/scripts`: a new generator, run after the existing rules-text generators. `datamine/files.txt` gains
  `raw/gameconfig/units/damageProfiles.json`.
- `apps/web/public/locales/*/gameKeywords.json` and `en/gameKeywordGaps.json` (generated).
- `shared/ability-text` (parser, renderer), and a popover-coloured variant of the shared tooltip in `packages/ui`.
- The relic ability panel is shared, so relic text in My Game's item details explains terms too. HRE mission hints
  use the same renderer and stay as they are.
