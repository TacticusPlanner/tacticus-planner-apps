## Context

`AbilityText` (`shared/ability-text`) parses the game's markup and renders every rules text in the app. A highlighted
term is a `<style="Name">` token; a few are also wrapped in `<link="tooltip:Keywords/X">`, which the parser drops
today. The game's language files describe terms under `Keywords/*` and `Traits/*_Description`; style names and those
keys are close but not equal (`Debuff_Pinned` is `UnitEffect_Pinned`, `Terminator_Armor` is `TerminatorArmour`).
Measured on v1.45.61: 84 used styles match by name, 12 need an alias, 7 have no description.

## Goals / Non-Goals

**Goals:** one lookup at render time; a refresh that cannot silently lose coverage; no effect on first paint.

**Non-Goals:** a glossary page; popups inside popups; explaining HRE mission hints; writing our own descriptions.

## Decisions

**1. Generate one file per language, keyed by style name.** `gameKeywords.json` maps a style name (or a link target)
to `{ name?, description, variables }`, the shape trait text already has. The style-to-description mapping lives only
in the generator, so the app does one lookup and cannot disagree with the data. Alternative: a mapping table in app
code like `style-icon.ts`; rejected because the generator needs the same table to know what to emit and check.

**2. Bake the values in.** Pierce ratios, alliance factions and shared effect values are written into `variables` at
generation. The catalog also serves the first two, but reading it at render time adds loading states to a tooltip for
data pinned to the same game release.

**3. Matching order in the generator:** alias; a `Keywords` entry equal to the style ignoring underscores and case;
for `Debuff_`/`Buff_` the `UnitEffect_` entry; for `Effect_`/`Tile_` the hex entry; then a trait description. `Stat*`
and `Faction_*` styles are never terms. Exact keywords win over traits, traits over effects for unprefixed styles, so
`Infiltrate` explains the trait and `Buff_Infiltrate` the effect.

**4. Scan the committed rules text.** The generator reads the style names from the generated ability, trait and mythic
quest files in all languages, so it runs last. It writes the uncovered ones to `en/gameKeywordGaps.json`, which the
test suite reads; the client never does.

**5. A term is its own component in `shared/ability-text`.** It reads the namespace through the existing
`useRulesText`, so the file loads after paint, only where a term is on screen, and a failure leaves plain text.
`AbilityText` gets `explainTerms` (default on); HRE hints and the popup's own text turn it off. Library pages need no
change.

**6. The shared Tooltip, in a card look.** `Tooltip` already covers hover, focus, Escape, tap and tap-elsewhere. Its
inverted background makes the game's term colours unreadable, so `TooltipContent` gets a `card` variant with the
popover colours. `DetailsOverlay` was considered: it is a sheet on phones, too heavy for one sentence.

**7. Desktop and mobile differ only in the trigger** (hover against tap), which the shared tooltip owns. Terms sit in
running text, so their tap area is the text itself (WCAG 2.5.8's inline exception, which the style guide's touch check
already grants links); enlarging it would make a tap on one line hit the term above.

**8. Tour:** the character and MoW ability steps gain a sentence about underlined terms; targets do not change.

## Risks / Trade-offs

- [Many tab stops in long texts] → accepted: hover-only text would exclude keyboard users.
- [A long term is one unbreakable box in the line] → terms are a few words; checked at phone width.
- [The game renames a keyword] → the generator and the test name the style that lost its description.
