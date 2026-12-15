## 1. Plan

- [x] 1.1 Stop a team after a battle whose uncleared covered objectives are all marked Stop here (one team per whole-battle mark, none when a qualifying team already ends there); verify `token-plan.test.ts`.
- [x] 1.2 Skip Close the gap retries for a team whose depth a Stop here set right before the battle; verify `milestone-push.test.ts`.

## 2. Page

- [x] 2.1 Grid whole-battle Stop here lowers the planned team's depth with the depth toast and Undo, Clear marks puts it back; verify `gridStopTeam` and `markBattleWithUndo` tests.
- [x] 2.2 Remember every Stop here / Try another team depth (with `cellsMarked`) and pass the stopped teams to the token plan view; verify `token-action-memory.test.ts`.
