## 1. API contract

- [x] 1.1 After the API change merges, run `pnpm --filter web api:pull <merge-sha>` and `pnpm --filter web api:types`; verify `api.ref` is that SHA and `raidAccess`, `callerRaidAccess`, `PUT guild/raid-access` and `GuildRaidHideReadiness` are in `schema.d.ts`
- [x] 1.2 Add the access types and `setGuildRaidAccess` to `entities/guild`, and `raidAccess` and `callerRaidAccess` to every guild fixture; verify typecheck and the existing guild tests

## 2. Raid access card

- [x] 2.1 Add the level-name map and `useGuildRaidAccessForm` in `features/guild-raid-access`; verify unit tests for saving on change, the Members `WholeGuild` confirmation, cancelling it without a save, and the rollback on failure
- [x] 2.2 Add `GuildRaidAccessCard`; verify component tests for a plain member (read-only), a pending and a rejected caller, a leader's choice saving at once, the 403 refresh, and a failed save putting the previous level back
- [x] 2.3 Render the card in Guild Settings for every linked member; verify a route test and `pnpm lint:fsd`

## 3. Raid readiness switch

- [x] 3.1 Add `useRaidReadinessShare` and `GuildRaidReadinessSwitch`; verify tests for the default on, turning it off saving the preference, loading, load failure with retry, and a failed save putting it back
- [x] 3.2 Render the switch in Guild Settings; verify the route test

## 4. Text, tour and privacy

- [x] 4.1 Add `guild.raidAccess.*` and `guild.raidReadiness.*` to `common.json` in en, de, es and fr, translated; verify typecheck of the keys
- [x] 4.2 Add the Raid access and Raid readiness steps to the Guild Settings tour with `tour.guild.steps.*` in every locale; verify the tutorial test on desktop and mobile
- [x] 4.3 Extend the privacy page's guild section with the access levels and the opt-out in every locale, and move its date; verify the privacy page test

## 5. Desktop verification (at or above 768px)

- [x] 5.1 On the local stack, with a verified Leader of a guild with stored hits: the card shows the defaults, a lowered Officer level saves and survives a reload, Members "Whole guild" asks first, and the tour steps highlight both parts
- [x] 5.2 As a plain Member of the same guild: the card is read-only and shows their access, and the switch saves and survives a reload

## 6. Mobile verification (below 768px)

- [x] 6.1 In a 420px same-origin iframe, as the Leader: the card reflows, saving works, and the tour steps target both parts
- [ ] 6.2 In the same iframe, as a pending Member: the card says they see guild totals until confirmed, and the switch works

## 7. Gates

- [x] 7.1 Run `pnpm test:run`, `pnpm typecheck`, `pnpm lint`, `pnpm lint:fsd` and `git diff --check`; verify all pass
