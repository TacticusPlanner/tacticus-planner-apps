## Why

REQ-305 / #1110 (a player, Dec 14 2026): the Next token card's actions read as redundant and as doing something else than they do. "Stop here" ("No chance with this team") and "Try another team" ("End this team after battle N − 1") sounded the same, and the player didn't see that Stop here also marks the battle for every team when no other team reaches it. "Maybe clear" ("Might clear with a retry") marks the battle's cells, which hold every team back from it, not just the team that tried. Severyn chose to keep the three actions and their behaviour and only make the copy say what each does (decision card, Dec 15).

## What Changes

- Hints: Maybe clear "Retry later · all teams wait"; Stop here "Lost: end this team here" (battle 1: "Lost: drop these objectives"); Try another team "Not tried: end this team here".
- Accessible names spell out the full effect, including that Stop here marks the battle only when no other team reaches it and that Try another team never marks it.
- Messages: Maybe clear "Marked <lane> battle N Maybe clear: every team plays other battles first"; a Stop here that also marked the battle says "<team> now plays up to battle N − 1. No other team reaches <lane> battle N, so it is marked Stop here".
- Spec: the requirement no longer says Maybe clear changes the team's depth (it hasn't since LE audit 4, R4).
- en/de/fr/es. No behaviour change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-event-token-plan`: Next token card heads the run tab (action copy, Stop here message, Maybe clear wording fixed to match behaviour).

## Impact

- `features/legendary-event-tokens/ui/token-mark-buttons.tsx` (battle-1 Stop here copy), `pages/legendary-events/ui/legendary-event/legendary-event-page.tsx` (Stop here message), `legendaryEvents` strings in en/de/fr/es, tests.
