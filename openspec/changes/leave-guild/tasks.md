## 1. Leave guild

- [x] 1.1 Pin the API types to the companion branch (`api:pull`) and add `leaveGuild`; verify `tsc -b`
- [x] 1.2 Add `GuildLeaveDialog`; verify tests for success, a 409 `concurrency` and a non-API failure
- [x] 1.3 Add Leave guild to the toolbar (button, or the leader's menu with Delete guild); verify view tests for both roles
- [x] 1.4 Add the sync and purge hints for 400 `validation` and 403 `forbidden`; verify tests that they show for those and not for 503
- [x] 1.5 Strings in en, de, es, fr; tour copy for the actions step

## 2. Before merge

- [ ] 2.1 Re-pin the API types to the merge SHA of the API PR
