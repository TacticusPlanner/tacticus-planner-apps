## 1. Descriptions

- [x] 1.1 Add `raw/gameconfig/units/damageProfiles.json` to `datamine/files.txt` and write `scripts/generate-game-keywords-i18n.mjs`; verify it exits 0, writes four `gameKeywords.json` files plus `en/gameKeywordGaps.json`, and that a second run leaves them byte-identical
- [x] 1.2 Register the namespace type in `i18next.d.ts`, list the generator in `AGENTS.md`, and add a translations test (same ids per language, real de/es/fr text, no unresolved token, every used style explained or a listed gap); verify the test passes

## 2. Popup

- [x] 2.1 Keep the `<link="tooltip:Keywords/X">` target on the styled node it wraps; verify parser tests cover linked, unlinked and unclosed links
- [x] 2.2 Add the `card` variant to `TooltipContent`; verify the existing tooltip tests and a new variant test pass
- [x] 2.3 Render explained terms with name and description, with `explainTerms` off for HRE hints and inside the popup; verify component tests cover focus, Escape, tap, plain stats, unit names, gaps, failed loading, and no nested term
- [x] 2.4 Grant explained terms the running-text exception in `e2e/style-guide.spec.ts` and record terms in the `ui-style-guide` tooltip rules; verify the spec type-checks

## 3. Tour

- [x] 3.1 Mention underlined terms in the character and MoW ability tour steps in en, de, es and fr; verify the tutorial tests pass

## 7. Stats by rank heading

- [x] 7.1 Give `LevelChart` a fixed two-line heading when it has notes; verify by test, and in a browser that no rank changes its height in en, de, es and fr
- [x] 7.2 Strengthen `--chart-grid` in both themes and set the comparison's 50% mark apart from its bar; verify in screenshots of the radar and charts, light and dark

## 4. Desktop verification

- [x] 4.1 At 1440px on a character with status-effect text, a MoW, an NPC and a raid boss: hover and keyboard focus open the popup, Escape closes it, colours are readable in light and dark themes, and the tour step reads correctly

## 5. Mobile verification

- [x] 5.1 At 390px with touch on a character and an NPC: a tap opens the popup inside the viewport, a tap elsewhere closes it, long terms do not overflow, and the tour step reads correctly

## 6. Gates

- [x] 6.1 `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd` and `git diff --check` pass
