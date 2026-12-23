## 1. Contract

- [x] 1.1 Pull the companion API change with `api:pull --local`. Verify that the generated schema carries `GET guild/raid/readiness`, `GET guild/raid/history` and `lastDefeated`, and that `pnpm typecheck` passes.

## 2. Shared pieces

- [x] 2.1 Move the raid status view model, catalog resolver, modifier helpers, HP bar, prime state and modifier list from `pages/dailies` to `features/guild-raid/status`, and map `lastDefeated`. Verify that Dailies' tests pass with only import paths changed, and that `pnpm lint:fsd` and `lint:knip` pass.
- [x] 2.2 `guild-raid/setting`: add the two pages to `BUILT_PAGES` and the paths, and replace `SEASONLESS_PAGES` with the per-page control map. Verify with unit tests for every landing scenario, "Officer opens a hidden page" and "Rows for the new pages".
- [x] 2.3 `guild-raid/performance`: add the readiness and history reads, keys and types, invalidated by the toolbar's Refresh, and readiness also by the opt-out switch. Verify with query-key and invalidation tests.
- [x] 2.4 Add `advance-readiness.ts`. Verify with unit tests for "A token arrives while the page is open", several arrivals at once, a full bucket, totals below Whole guild and a device clock that is wrong.

## 3. Shell

- [x] 3.1 Serve the two routes, and drive the Season select, Filters, their texts and reasons from the control map. Verify with layout tests for "Overview's path", "Unknown page", "From Damage to Tokens and back" and "From Damage to History".

## 4. Readiness on the Overview

- [x] 4.1 Add `readiness-view.ts` (tiles, chips, order, row texts, countdowns). Verify with unit tests for the tiles' worked example, "Everyone shares and nobody is capped", "Default order" and all three states.
- [x] 4.2 Build the desktop page: tiles, sortable table, freshness line, "Hide my readiness", levels, skeleton and failure. Verify with component tests for "Opted out", "No Planner account", "Opted-out caller", "Member" and "Load failure".
- [x] 4.3 Add `useRefreshOldHits`. Verify with hook tests for "Old hits", "Recent hits", no second refresh while mounted, and a failed refresh.
- [x] 4.4 Build the mobile page: small tiles, compact rows with details, "Show N more players". Verify with component tests for "Phone" with `useIsMobile()` true.
- [x] 4.5 Add the readiness tour steps to the Overview's for desktop and mobile, with `tour.*` keys in en, de, es and fr. Verify in `guild-performance.tutorial.test.tsx` for both forms.
- [x] 4.6 Show and count the bomb of a player without a sync: roster, phone list, tiles, bomb sorts, Your overview, the estimate's explanation and the privacy notice. Verify with unit and component tests, and in the browser against the local guild's hits.
- [x] 4.7 Show the tokens the guild's hits tell for a player without a sync, with a range where they don't settle the count: roster, phone list, tiles, sort, live countdown, the estimate's explanation and the privacy notice. Verify with unit and component tests, and in the browser against the local guild.
- [x] 4.8 Show burned tokens per player in the roster and the phone details, and the guild's total on the Capped & idle tile. Verify with unit and component tests, and in the browser against the local guild.

## 5. Overview

- [x] 5.1 Build the Current boss card from `features/guild-raid/status`, desktop and mobile. Verify with component tests for "A living boss", "After a kill" today and on an earlier day, unknown prime HP, a prime without modifiers, and the hit count left out at Own hits only.
- [x] 5.2 Handle the time between seasons and a status failure. Verify with component tests for "Between seasons", a hidden Leaderboard, "The guild's raid was never read", and a failed status with the roster still shown.
- [x] 5.3 Add the readiness tiles and roster with the comp filter. Verify with component tests for "Picking a comp", "Nobody matches", "No comps recorded" and 10 rows before "Show N more".
- [x] 5.4 Generate the game's modifier texts and unit names in all four languages and use them on the Overview, in Dailies and in the Library. Verify with a test over every kind of modifier in the game data.
- [x] 5.5 Show a prime's modifiers on the Overview as icons on its HP bar with the text in a hint. Verify with component tests and that every modifier has a shipped icon.
- [x] 5.6 Show each target's bomb kill chance and, on the Bombs available tile, the ready bombs' damage, the usually active players and the assumed bombs. Verify with unit tests for the distribution and the bot's worked example, component tests for "Kill chance" and a missing damage range, and in the browser against the local guild.

## 6. History

- [x] 6.1 Add `history-view.ts` (scales, segments, gaps, highlights, tooltip, table). Verify with unit tests for the worked example, "A missed season", "One stored season", "A boss some seasons never had", "Whole guild", "Change over a missed season" and values outside 0.5 to 1.6.
- [x] 6.2 Build the chart with crosshair, pinning, keyboard and live region. Verify with component tests for "Hover", "Keyboard", Escape and a tap elsewhere.
- [x] 6.3 Build the Player select on `pp`, the table, the legend, the levels and the states. Verify with component tests for "Member", an unconfirmed member, the empty filter, loading and failure, and `pp` surviving a switch to Performance.
- [x] 6.4 Pick the three highlight colours and check them for contrast and colour-blind separation on both themes. Verify by recording the values and results in this task. Recorded (chart-2, chart-3, chart-6; all pairs): light `#7b5bcd`, `#048149`, `#c34189` on `#ffffff`, worst colour-blind ΔE 8.4, normal vision 16.8; dark `#a388f8`, `#3fb171`, `#d84497` on `#1d2028`, worst 8.7, normal 19.3; every colour at least 3:1 on its surface.
- [x] 6.5 Add the History tour steps for desktop and mobile, with `tour.*` keys in all four locales. Verify in the tutorial test for both forms, including "Member's tour".

## 7. Your overview

- [x] 7.1 Add the Right now cards with their visibility, states and links. Verify with component tests for "Worked example", "Leaders hide History", "Never synced", an opted-out caller, no live season, a single PI, one failed card and every page hidden.
- [x] 7.3 Add "Your guild right now" for a role without the Overview, with its tour step. Verify with component tests for the default Member, the Overview visible, Own hits only and an unconfirmed member.
- [x] 7.2 Add the Right now tour step in all four locales. Verify in the tutorial test for desktop and mobile.

## 8. Settings and privacy

- [x] 8.1 Update the readiness card's text and add its link. Verify with component tests for the link when the Overview is hidden, and for "Readiness follows the switch".
- [x] 8.2 Update the privacy notice and its "last updated" date in all four locales. Verify with the privacy page tests for "Notice covers raid access" and "Localized notice".

## 9. Copy

- [x] 9.1 Add every new string to `guildPerformance` and `common`, with real de, es and fr translations at the quality of the sibling keys. Verify that the key-parity test passes and that no translated value equals its English source, except names and numbers.

## 10. Gates

- [x] 10.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd`, `lint:knip` and `git diff --check`, and verify that all pass.

## 11. Shared verification (full local stack through Aspire)

Data states needed, as reversible local fixtures per `tp-manual-ui-verification` where the local database lacks them:

- A guild with a live season and at least 3 stored seasons, one of them missed by a current member.
- Members who share, one capped, one opted out, one without a Planner account, one who synced over 14 days ago.
- Accounts for a confirmed Leader, a Member, an unconfirmed Member, and an Officer at Own hits only.
- A boss that is alive, a boss just killed, and no active season.

- [x] 11.1 Compare every season's PI on History with Performance for two filters. Verify that they are equal.
- [x] 11.2 Hide each new page from Officers and from Members in turn. Verify that the nav item goes, the URL opens the role's first page, and the API's history read answers 403 while the readiness read returns only the own row and the totals.
- [x] 11.3 Turn the opt-out on and off. Verify the Leader's roster, the tiles and the player's own row.

## 12. Desktop verification (at least 768px)

- [x] 12.1 Check the readiness tiles and roster, on the Overview and Your overview, as each of the four accounts, with sorting, chips, countdowns passing zero, and the light theme.
- [x] 12.2 Check the Overview in all three boss states, the comp filter, and landing there from `/guild/raid` as a Leader.
- [x] 12.3 Check History: highlights, crosshair, pinning, keyboard, gaps, and both themes.
- [x] 12.4 Check Right now on Your overview, and the new text in Guild Settings › Personal.
- [x] 12.5 Play the tours on Overview, History and Your overview as a Leader and a Member.

## 13. Mobile verification (below 768px, in a same-origin 390px iframe)

- [x] 13.1 Check readiness on the Overview: small tiles, compact rows and their details, "Show N more players", and no sideways scrolling.
- [x] 13.2 Check the Overview: the panels' order, the modifier hints on tap, and the comp row scrolling within itself.
- [x] 13.3 Check History: tap to pin, the tooltip staying on screen, the season labels and the table.
- [x] 13.4 Check Right now's layout on Your overview.
- [x] 13.5 Play the tours on Overview, History and Your overview.
