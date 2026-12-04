## 1. Contract and entity

- [x] 1.1 Pull the API contract from the companion change (`pnpm --filter web api:pull <sha>`, or `--local` until it is pushed) and run `api:types`; verify `schema.d.ts` has the four settings and modifiers operations
- [x] 1.2 Add `entities/guild-raid/settings`: the reads and writes, query keys, `firstPageFor` and `BUILT_PAGES`; verify unit tests for `firstPageFor` per role and for an unbuilt page

## 2. Shared filter feature

- [x] 2.1 Move `BossRarityGrid`, `bossRows`, `sortPicks`, `DIFFICULTIES` and the filter body from `pages/guild-performance` into `features/guild-raid-filters`, with their tests; verify the page's filter tests still pass and `pnpm lint:fsd` is clean
- [x] 2.2 Make `parseView`, `writeView`, `changedFilterCount` and the filter summary take the guild default as their base; verify unit tests where a guild default of Encounters All is omitted from the URL, counted as 0 and restored by Reset

## 3. Guild Raid pages

- [x] 3.1 Read the settings in `GuildPerformanceLayout` and use them as the base: skeleton while loading, automatic filter on failure, the full filter sent to the API; verify page tests for a guild default, a narrowed filter, the loading skeleton and a failed settings read
- [x] 3.2 Replace the `/guild/raid` index redirect with the first-page component; verify tests for a Member with defaults (→ Damage), an Officer with Leaderboard set, the query kept, loading and failure
- [x] 3.3 Show the season's modifiers in the Loops boss dialog; verify tests for a boss text, an empty prime, and a 403 or failed read showing none

## 4. Guild Settings cards

- [x] 4.1 Build `GuildRaidDefaultsCard` saving as it changes: the first-page selects (an unbuilt stored page shown as coming soon), the Bosses Automatic/Custom segmented control and grid, the three filter controls, the last-change line, the failed-save rollback and the 409 conflict line; verify component tests for each, including serialised quick changes and no stored season
- [x] 4.2 Build `GuildRaidModifiersCard`: encounters grouped by rarity and set with `portrait-sm` portraits, 60-character fields that save on Enter or blur and revert on Escape, the "Copy from season" menu with its replace confirmation, and the loading, failure and `EmptyState` no-season states; verify component tests for each
- [x] 4.3 Render both cards in `GuildSettingsRoute` below the raid access card, for confirmed Leaders and Co-Leaders only; verify route tests for a Leader, an Officer and a Member

## 5. Text and tour

- [x] 5.1 Add the cards' and dialog's strings to `common` and `guildPerformance` in en, de, es and fr, translated at the quality of the sibling namespaces; verify the translation completeness tests
- [x] 5.2 Add the two optional steps to the Guild Settings tour (`guild.tutorial.ts`) on desktop and mobile, with `tour.guild.steps.*` in every locale; verify the tutorial test shows them for a Leader and not for a Member

## 6. Desktop verification (at or above 768px)

- [x] 6.1 On the local Aspire stack, as a Leader of a guild with stored seasons (dev role switch): save Members' first page Loops and default Encounters All; reload; verify the card shows them with "Last changed by" and the tour highlights both cards
- [x] 6.2 Switch to Member: verify `/guild/raid` lands on Loops, Damage opens with Encounters All and a 0 count, and a Loops dialog shows a modifier typed as the Leader

## 7. Mobile verification (below 768px)

- [ ] 7.1 In a 420px same-origin iframe of `/guild/settings` as the Leader: verify the Raid defaults card reflows, the grid scrolls sideways, saving works, and the tour step targets the card
- [x] 7.2 In the same iframe as a Member: verify `/guild/raid` lands on the first page and the Loops dialog shows the modifier

## 8. Gates

- [x] 8.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd`, `pnpm lint:knip` and `git diff --check`; verify all pass

## 9. Loop, enemy positions and layouts

- [x] 9.1 Pull the API's position fields; key enemies by `<Difficulty>:<set>:<encounterIndex>` in `enemyKey`; verify a test that two same-unit primes get two keys
- [x] 9.2 Leaderboard: set rows (left prime, boss, right prime) with `encounterRows`, the highest rarity first, the plain boss grid without primes; verify model tests for the order and a set without its boss
- [x] 9.3 Loops: the pick's cards side by side, the highest rarity first, with name over rarity and set and two-line loop rows; scroll sideways with snap on mobile
- [x] 9.4 Modifiers card: the highest rarity first, a row of left prime, boss, right prime per set; verify the order tests
- [x] 9.5 Raid defaults: Automatic reads "the loop", Custom needs a boss hit in the latest season and starts from the loop's pairs with hits; the summary line names the automatic pick "loop bosses"; strings in every locale
- [x] 9.6 Name a prime that is a playable character by that character (`useRaidBossDisplay().name`), and Silent King's two Menhir primes "Menhir – Hapthatra" and "Menhir – Mesophet" by slot (`encounterName`), keeping Menhir's portrait; verify the hook test
- [x] 9.7 On the local stack: verify Loops shows only the loop's five cards side by side, Leaderboard shows Silent King's two Menhirs in one row, and both read well at 420px

## 10. Guild Settings categories

- [x] 10.1 Split Guild Settings into General, Raid and Personal tabs, one route each under `/guild/settings` (index redirects to General), with `guild.settingsTabs.*` in every locale; verify route tests for the tabs, each category's cards and the redirect count
- [x] 10.2 Give each category its own tour (General: players, API key; Raid: access, defaults, modifiers; Personal: readiness); verify the tutorial tests
- [x] 10.3 Point the claims notice and the Dailies key-rejected link at `/guild/settings/general`; verify their tests and the three tabs on the local stack at desktop width and 420px

## 11. Boss picker by position

- [x] 11.1 Replace the boss × rarity grid with the set picker (`BossSetPicker`): a row per rarity, the highest first, a chip per fought set led by its code (M1, L4) over the portrait and name, rarity labels toggling their row, and the presets The loop, Legendary + Mythic and Clear; used by Filters and the Raid defaults Custom pick; strings in every locale; verify the picker tests and the defaults card test
- [x] 11.2 Verify the picker on the local stack in the Filters dialog at desktop width and as the sheet at 420px

## 12. Order and defaults

- [x] 12.1 Loops cards in fight order left to right; Leaderboard rows and the Damage encounter list the highest set first, each boss before its primes; verify the model tests
- [x] 12.2 Default Encounters to All (with the API change), and read the third options "Boss + primes" and "Battle + bombs" in every locale; verify the filter, summary and page tests

## 13. Who sees each page

- [x] 13.1 Pull the contract with `hiddenPages` and send it on every save; add "Who sees each page" to the Raid defaults card (a switch per built page for Officers and Members, no Your overview row) with strings in every locale; verify the card test
- [x] 13.2 Leave hidden pages out of the Guild nav from the cached settings, send a hidden page and a hidden first page to the role's first visible page (Guild Members when none), and verify the first-page, nav and page tests

## 14. Privacy

- [x] 14.1 Pull the contract with `privacy` and send it on every save; add "Privacy" to the Raid defaults card (team minimum select, show-names switch) with strings in every locale; verify the card test
- [x] 14.2 Name others below Whole guild when the guild shows names (`seesNames`), give the Team hidden tooltip the guild's minimum, and make the access notice's names and teams lines follow the settings; verify the access, team strip, access notice and Leaderboard tests

## 15. Target column

- [x] 15.1 Show a sortable Target column (encounter icon, name, rarity and set) in the Damage hit table, and the same line on hit cards, when the hits cover more than one encounter; "Player" holds only the player; verify the page tests and check the table and cards in the browser
- [x] 15.2 Give that table the compact team strip (32px portraits overlapping by 12px, 132px) and let it replace the cards from 51rem; verify the team strip test and check the table at an 860px list

## 16. Hit list filters

- [x] 16.1 Add Player, Target, Time and Team filters to the Damage hit list (header buttons, labelled buttons over the cards), kept in the URL, applied in the browser to the list and its spread, with the count, chips, Clear all and the list-only note, in every locale; verify the model and page tests and check the table and cards in the browser
- [x] 16.2 Remove the encounter list (and its phone picker) from Damage; one picked target shows that encounter's detail, and an old `encounter=` link becomes the Target filter; verify the view and page tests and check the page in the browser
- [x] 16.3 Head the Damage detail "All encounters" when no target is picked, and with the picked combination's overlapping icons ("+N") and up to three names otherwise, both with the count and each rarity's sets; verify the page test and check it in the browser
- [x] 16.4 Remove the toolbar Player select (and its locked You chip) from Damage; an old `player=` link becomes the hit list's Player filter; verify the view and page tests
- [x] 16.5 Make the Damage figures follow the hit list filters where the browser has the hits: all of them at Whole guild, the caller's own at Own hits only; keep the summary's guild figures between; say which in the note; verify the figures and page tests and check it in the browser
- [x] 16.6 Bring the Slice 5 shell, Damage and Leaderboard requirements in line (toolbar without Player, privacy-aware names and team tooltip, the selection from the Target filter, the mobile flow without the encounter scroller) as MODIFIED deltas; verify `openspec validate`
- [x] 16.7 With players picked at Whole guild, show their average and best against the guild's (other filters kept), with the band-coloured difference; the spread's line stays the guild average; verify the page test and check it in the browser
- [x] 16.8 Add `portrait-xs` (32px) to the portrait ramp for units in an overlapped group in a row (token, `EntityIcon` sizes, ui-sizing and ui-style-guide rule 6 in both skill mirrors); use it for the hit table's compact team and the Leaderboard's team stack; verify the size and team strip tests
- [x] 16.9 Leaderboard: rows 52px (56px on phones) with the 32px stack, and the card header shows the guild average instead of the best hit; verify the page test and check it in the browser
- [x] 16.10 Drop the slot-colour borders from encounter icons (Loops keeps its slot-coloured bars); spread dots at full opacity (4.4:1 or more against the track in both themes, from about 2.7:1 in light), and the caller's dots marked with a text-colour ring behind a card gap only beside others' dots (the blue ring measured 1.0 to 1.7:1 against the band colours); verify the spread test and check both themes
- [x] 16.11 Add a remembered "Highlight me" switch to the Damage and Leaderboard toolbar that drops the caller's You chips, row tints and spread rings for sharing; verify the page test and check it in the browser
- [x] 16.12 Address the local review: hidden hit-list columns stop filtering (their stored pick stays in the URL), Highlight me moves to the page header's Settings dialog (ui-style-guide rule 3), the filter options hook and the list's ordering and set ranges move to `model/`, the request types derive from the generated schema, chip names and set ranges use i18n keys, picker headings use `PopoverTitle`, and tests query buttons by role; verify the model and page tests

## 17. Review of #933

- [x] 17.1 Remove the `GuildRaidPerformance` gates (nav, `/guild/raid`, Guild Settings' Raid and Personal tabs); the apps and API changes ship together; verify the nav and settings route tests
- [x] 17.2 Show the guild role switch in builds with `VITE_GUILD_TESTING_SWITCHES=true` (`.env.staging`, `.env.example`), as well as in development
- [x] 17.3 Send the settings revision with `PUT guild/raid-access` in the settings saves' mutation scope, keep the returned revision, and read the settings again on 409; pull the API contract; verify the access form and card tests
- [x] 17.4 Reset the Guild Raid reads when the caller's guild changes (one query-cache listener); verify its unit test
- [x] 17.5 Damage: key the hit list by the selection so its sort starts again (by damage for one target), move the sort to `model/hit-sort` with tests and set `aria-sort="none"` on the other sortable headers; "Until" takes its whole minute; the empty state's Clear filters goes back to the guild's default filter (also on Leaderboard); one "Clear filters" label for the four clear actions
- [x] 17.6 Modifiers: "Copy from season" reads the automatic summary (`AUTOMATIC_FILTER`, now in the performance entity) and Enter then blur sends one save; verify the card test
- [x] 17.7 Players card: one "…" menu per row (Set or Edit name, Confirm claim, Reject last), the name editor a narrow `ResponsiveDialog` with Clear name in its body and "Save name", a skeleton while loading, "Confirm all claims"; verify the card tests
- [x] 17.8 Style guide: drop the per-page question line; filter chips `border-primary bg-primary/10`, the unconfirmed banner `Alert variant="warning"`, option rows `interactive-surface`, no hover on leaderboard rows; portraits on the portrait ramp; `SetChip` selected `bg-primary/10`; `EmptyState` on Loops, a skeleton while hits load; the filter note in an `InfoPopover`; `TruncatedText` for truncated names; "Who sees each page" on the `Table` primitives; copy nits (what was copied, "Couldn't", "average")
- [x] 17.9 Move the Damage figures (`encounterFigures`), the Leaderboard sections and the loop card totals to `model/` with tests
- [x] 17.10 Remove the boss and prime modifiers (the Guild Settings card, the Loops dialog lines, the settings entity's reads and save hook, the tour step and every locale's copy): boss and prime modifiers are out of scope here. They were built and then removed before release: they bundled two things, modifiers for the performance graphs and the guild's notes or raid plan, and nothing used them yet. They may come back, split, with Slice 6.
