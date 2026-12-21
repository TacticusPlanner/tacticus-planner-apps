# Proposal

Fixes tacticus-planner-apps#1084 (UserJot REQ-300).

## Why

A team card treated "already cleared" as battles 1..n only. After a missed battle, every later cleared battle counted as still to play: with battles 1–3 and 5–11 cleared, the card read "4–12" and "1–3 cleared · safe to 10 · 11–12 likely", while the Run tab proposed only battle 4.

## What Changes

- The card reads every battle its covered objectives cleared, not only the run from battle 1.
- The depth pill lists only the battles left ("4, 12"; "4 +3" past two runs). The bar greys every cleared battle. The summary lists the cleared battles as runs and names only the battles left in each band ("1–3, 5–11 cleared · 4 safe · 12 likely").
- The depth editor's breakdown and the team editor's depth pill read cleared battles the same way.
- Without a gap nothing changes. The Next token's safe-depth floor keeps the run from battle 1.
- Strings in en, de, es and fr.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-event-teams`: "Each Event board lane column has a Teams section with one card per team" reads battles cleared after a missed one.

## Impact

- `entities/legendary-event`: `teamClearedBattles` and `lib/battle-runs.ts`.
- Teams view model, `team-depth-bar.ts`, `team-card.tsx`; `clear-depth-breakdown.ts`, `clear-depth-display.ts`, `clear-depth-editor.tsx`, `team-editor-dialog.tsx`.
