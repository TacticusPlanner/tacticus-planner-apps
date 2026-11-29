## 1. Contract and entity

- [ ] 1.1 Pull the API contract from the companion change (`pnpm --filter web api:pull <sha>`, or `--local` until it is pushed) and run `api:types`; verify `schema.d.ts` has the four settings and modifiers operations
- [ ] 1.2 Add `entities/guild-raid/settings`: the reads and writes, query keys, `firstPageFor` and `BUILT_PAGES`; verify unit tests for `firstPageFor` per role and for an unbuilt page

## 2. Shared filter feature

- [ ] 2.1 Move `BossRarityGrid`, `bossRows`, `sortPicks`, `DIFFICULTIES` and the filter body from `pages/guild-performance` into `features/guild-raid-filters`, with their tests; verify the page's filter tests still pass and `pnpm lint:fsd` is clean
- [ ] 2.2 Make `parseView`, `writeView`, `changedFilterCount` and the filter summary take the guild default as their base; verify unit tests where a guild default of Encounters All is omitted from the URL, counted as 0 and restored by Reset

## 3. Guild Raid pages

- [ ] 3.1 Read the settings in `GuildPerformanceLayout` and use them as the base: skeleton while loading, automatic filter on failure, the full filter sent to the API; verify page tests for a guild default, a narrowed filter, the loading skeleton and a failed settings read
- [ ] 3.2 Replace the `/guild/raid` index redirect with the first-page component; verify tests for a Member with defaults (→ Damage), an Officer with Leaderboard set, the query kept, loading and failure
- [ ] 3.3 Show the season's modifiers in the Loops boss dialog; verify tests for a boss text, an empty prime, and a 403 or failed read showing none

## 4. Guild Settings cards

- [ ] 4.1 Build `GuildRaidDefaultsCard` saving as it changes: the first-page selects (an unbuilt stored page shown as coming soon), the Bosses Automatic/Custom segmented control and grid, the three filter controls, the last-change line, the failed-save rollback and the 409 conflict line; verify component tests for each, including serialised quick changes and no stored season
- [ ] 4.2 Build `GuildRaidModifiersCard`: encounters grouped by rarity and set with `portrait-sm` portraits, 60-character fields that save on Enter or blur and revert on Escape, the "Copy from season" menu with its replace confirmation, and the loading, failure and `EmptyState` no-season states; verify component tests for each
- [ ] 4.3 Render both cards in `GuildSettingsRoute` below the raid access card, for confirmed Leaders and Co-Leaders only; verify route tests for a Leader, an Officer and a Member

## 5. Text and tour

- [ ] 5.1 Add the cards' and dialog's strings to `common` and `guildPerformance` in en, de, es and fr, translated at the quality of the sibling namespaces; verify the translation completeness tests
- [ ] 5.2 Add the two optional steps to the Guild Settings tour (`guild.tutorial.ts`) on desktop and mobile, with `tour.guild.steps.*` in every locale; verify the tutorial test shows them for a Leader and not for a Member

## 6. Desktop verification (at or above 768px)

- [ ] 6.1 On the local Aspire stack, as a Leader of a guild with stored seasons (dev role switch): save Members' first page Loops and default Encounters All; reload; verify the card shows them with "Last changed by" and the tour highlights both cards
- [ ] 6.2 Switch to Member: verify `/guild/raid` lands on Loops, Damage opens with Encounters All and a 0 count, and a Loops dialog shows a modifier typed as the Leader

## 7. Mobile verification (below 768px)

- [ ] 7.1 In a 420px same-origin iframe of `/guild/settings` as the Leader: verify both cards reflow, the grid scrolls sideways, modifier rows stack, saving works, and the tour steps target both cards
- [ ] 7.2 In the same iframe as a Member: verify `/guild/raid` lands on the first page and the Loops dialog shows the modifier

## 8. Gates

- [ ] 8.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd`, `pnpm lint:knip` and `git diff --check`; verify all pass
