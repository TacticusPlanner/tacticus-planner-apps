## 1. Contract

- [x] 1.1 After the API half applies, run `pnpm --filter web api:pull --local` and `api:types`; verify `schema.d.ts` has `excludedPlayers` on both reads and the filter, and `bombs` on player figures

## 2. Shared rules and entity

- [x] 2.1 Add `yourOverview` and `performance` to `BUILT_PAGES` (rail order) and a `pagePath()` map; use it in the layout redirects, the landing and the hidden-path nav hook; verify first-page tests for the spec's three landing scenarios and that Performance gets a row in "Who sees each page" while Your overview does not
- [x] 2.2 Pass `excludedPlayers` through the summary and hits reads and include it, sorted, in their query keys; verify key tests for equal exclusions in any order
- [x] 2.3 Parse and write `pp` and `px` in the view, dropping both without `seesOthers` and dropping a `pp` the summary doesn't list; verify URL round-trip tests and the shared-link scenario

## 3. Performance

- [x] 3.1 Add `model/performance-view.ts` (player rows, percentages, bands, fair share, breakdown orders, selected player's per-enemy rows and strip dots, member view); verify unit tests for the spec's worked example, the chips order, the strip position and "Not enough players"
- [x] 3.2 Add the `BarList` component and the four player charts, PI tooltip, count line and the "Not enough players" state; verify component tests per chart
- [x] 3.3 Add the breakdown with its three modes, key and Show all; verify tests for each mode and the 8-row limit
- [x] 3.4 Add the Player select, Exclude players and the one-player view (summary bar, two per-boss charts, hit strip); verify tests for rank, Back to whole guild, excluding the selected player and the second summary read
- [x] 3.5 Add the level variants (member view with scale, Own without max, unconfirmed guild averages) and the mobile switcher, ranked list and expandable breakdown; verify tests per level and on mobile
- [x] 3.6 Register the route and nav entry (after Loops) with label and description; verify navigation and route tests

## 4. Your overview

- [x] 4.1 Add `model/your-overview-view.ts` (stats and captions, per-encounter rows and scale, top 5, Discord text); verify unit tests for the spec's worked examples, Own hits only captions and the Discord lines
- [x] 4.2 Build Your season, the per-encounter comparison and Your best hits with Copy for Discord and the Damage link (`hp` set to the caller); verify component tests, including fewer than five hits and no hits in the filter
- [x] 4.3 Add the unconfirmed state and the mobile layout (2 × 2 stats, values under bars, hit cards); verify tests per level and on mobile
- [x] 4.4 Register the route at `your-overview` and the nav entry (first in the group) with label and description; verify navigation and route tests

## 5. Tours and copy

- [x] 5.1 Add Performance and Your overview steps to `guild-performance.tutorial.ts` (desktop and mobile, optional where not rendered) with their `tour.guildPerformance.*` keys; verify tour tests, including the member's skipped steps
- [x] 5.2 Add every new key to `guildPerformance` and the nav keys to `common` in en, de, es and fr, translated at the quality of the sibling keys; verify the i18n completeness test

## 6. Desktop verification (1280px, local Aspire stack, season 114)

- [x] 6.1 As Leader (Whole guild): Performance charts, breakdown modes and Show all, Player select view, Exclude players moving PI; Your overview with all four stats and captions, comparison, best hits, Copy for Discord
- [x] 6.2 With the dev role switch on Member and on an Own-only Officer: member view, no Player select or Exclude; Your overview captions without guild figures at Own
- [x] 6.3 Hide Performance from Members in Guild Settings › Raid: it leaves the Member's nav and its URL opens Your overview; Your overview has no row; tours on both pages

## 7. Mobile verification (390px iframe on the app origin)

- [x] 7.1 Performance: switcher and ranked list, expandable breakdown, Player select and Exclude wrapping in the toolbar, one-player view stacked
- [x] 7.2 Your overview: 2 × 2 stats, comparison rows, hit cards, no horizontal scroll; tours on both pages

## 8. Gates

- [x] 8.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd` and `git diff --check`; verify all pass
- [ ] 8.2 Before merge: re-pin `api.ref` to the API merge SHA with `api:pull <sha>`; verify CI's contract check
