## Why

REQ-302 / apps#1102 (Lysander LRE): a player estimated their Beta Psyker team through battle 12, couldn't clear battle 11, marked it Stop here, and the planner still sent the team to battle 12. A Stop here on the progress grid only marked battle 11's uncleared cells; when battle 11 was won but objectives were missed, its defeat-all was cleared, battle 12 stayed open and the team kept its estimated depth. Close the gap could also offer the stopped battle back to the same team as a "lowered depth" push after a card Stop here that marked no cell.

## What Changes

- A Stop here on a whole battle from the progress grid (row "⋯" menu or Edit marks battle number) also ends the team the token plan plays first on that battle (else the lane's team reaching it furthest that has something left to clear there): its current-run depth becomes the battles before it, as the Next token card's Stop here does, with the same depth toast and Undo. Clear marks on that battle, or Undo, puts the depth back. Battle 1 keeps today's marks only.
- Token plan safety net: on a battle with Stop here marks, a team whose still-uncleared covered objectives there are all marked plays no later battle. On a whole-battle mark only the team losing the most marked points is stopped, and none when a qualifying team already ends right before the battle.
- Close the gap never offers a team the battle a Stop here (card, grid, or Try another team) ended it before, while its depth is still the one that action set.
- The `legendary_event_depth_set` analytics event gains source `grid`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-event-token-plan`: Stop here ends the team that fell short (grid whole-battle Stop here, plan safety net).
- `legendary-event-run-forecast`: Close the gap never retries a team a Stop here ended.

## Impact

- `features/legendary-event-tokens/lib`: `token-plan.ts` (`stoppedTeams`, `tokenOn`), `milestone-push.ts` (`stoppedAt`), `token-marks.ts` (`gridStopTeam`), `token-plan-view.ts` / `use-token-plan.ts` (`stoppedTeams` input).
- `features/legendary-event-plan`: `use-annotations.ts` (`markBattleWithUndo`), depth source `grid`.
- `pages/legendary-events`: `legendary-event-page.tsx` handlers, `token-action-memory.ts` (remembers every Stop here depth, `cellsMarked`).
- No API or stored-data change; the remembered depths stay in local storage.
