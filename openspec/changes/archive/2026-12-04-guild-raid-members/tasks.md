## 1. API contract

- [x] 1.1 After the API change merges, run `pnpm --filter web api:pull <merge-sha>` and `pnpm --filter web api:types`; verify `api.ref` is that SHA and the new operations and fields are in `schema.d.ts`
- [x] 1.2 Add requests, types and the players query to `entities/guild`; verify typecheck

## 2. Players card

- [x] 2.1 Add the row model in `features/guild-players`; verify unit tests for every claim state, `nameMatch` value, unknown player and own claim
- [x] 2.2 Add the table, the cards and the former group; verify component tests for both layouts, loading, failure and an absent card
- [x] 2.3 Add the name editor; verify tests for limit, clear, failed save, a draft kept over a refetch, and the duplicate warning
- [x] 2.4 Add confirm, reject and Confirm all; verify tests for dialogs, preview, result counts, `guildClaimChanged` and `guildVerificationRequired`
- [x] 2.7 Label players by their synced Tacticus name before the masked id, except a rejected claimant's, and move Set name into the Actions column; verify row-model and card tests
- [x] 2.6 Show assigned names on the Members tab through `displayLabel`; verify a members-list test for both layouts
- [x] 2.5 Show the card in Guild Settings; verify `pnpm lint:fsd` and the bundle budget pass

## 3. Notices and refusals

- [x] 3.1 Add the claim notices on the Guild page and the second-leader advice; verify tests per role and state
- [x] 3.2 Map `guildVerificationRequired` in the delete dialog, the registration form and the key card; verify tests for text and the kept key

## 4. Text, tour and privacy

- [x] 4.1 Add all new strings in en, de, es and fr; verify the locale key check and that no English text is left in de, es or fr
- [x] 4.2 Add optional Players steps to the guild tour for desktop and mobile with `tour.guild.steps.players.*` in every locale; verify `guild.tutorial.test.tsx` covers both
- [x] 4.3 Update the privacy page and its date in every locale; verify its tests

## 5. Desktop verification (viewport at or above 768px)

- [ ] 5.1 On the full Aspire stack, as a verified leader of a guild with an unclaimed member, a pending claim without a name, a differing name, a Leader claim and a former player, verify the table, name editing, confirm, reject, Confirm all and the tour
- [ ] 5.2 As a Member with a pending claim and one with a rejected claim, verify the notices and that the card is absent

## 6. Mobile verification (viewport below 768px)

- [ ] 6.1 With the data of 5.1 in a 420px same-origin iframe, verify the cards, the name dialog, the actions, Confirm all and the tour
- [ ] 6.2 With the data of 5.2, verify the notices

## 7. Gates

- [x] 7.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd` and `git diff --check`; verify all pass
