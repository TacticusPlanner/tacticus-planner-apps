# Tasks

Commands: see this repo's AGENTS.md.

## 1. No hits in the season

- [x] 1.1 Add `NoHitsInSeason` to `performance-states.tsx` and show it from the layout when `summary.availableBosses` is empty, before the No boss picked branch. Verify: a test opens Leaderboard on a summary with no available bosses and sees `gp-no-hits` while the layout stays.
- [x] 1.2 Add `state.noHits.title` (with `{{season}}`) and `state.noHits.body` to `guildPerformance.json` in en, de, es and fr. Verify: each file parses and has both keys.

## 2. Small fixes from first feedback

- [x] 2.1 Label only the newest non-final season "Live" and an older non-final one "Ended" (`toolbar.seasonEnded` in en, de, es, fr). Verify: a test with seasons 115 and 114 not final and 113 final lists Live, Ended, Final.
- [x] 2.2 Give the "N picks" chip a `Tooltip` listing every pick, and name them in its accessible name. Verify: a test focuses the chip, sees each pick in the tooltip, and a click still removes it.
- [x] 2.3 Reword `summary.parts.loop` to the 5 highest bosses hit in en, de, es and fr.

## 3. Verification

- [x] 3.1 Run the Guild Performance tests, the web typecheck, and Prettier and ESLint on the changed files. Verify: all pass with no new warnings.
- [ ] 3.2 Open a season without hits in the local stack against the API half. Verify: the new card shows, and a season with hits still opens on the highest sets it fought.
