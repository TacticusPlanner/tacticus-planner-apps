## 1. Missions order

- [x] 1.1 Order tokens by battle availability instead of lane order, weighing each token with the tokens that open its battle, and re-value tokens in the new order (`revalueTokens`); verify unit tests for two teams on one lane, a chain through an earlier battle and re-valued points.
- [x] 1.2 Add swap paths (`missionSwapPath`) and per-token swapped lineups on safe clears only (`lineupVariants`), played when they move a current mission further; verify unit tests for the path, objective and lane checks, and the safe-clear limit through `buildTokenPlanView`.

## 2. UI

- [x] 2.1 Show the swapped lineup and swaps line on the Next token card, the swaps line on Up next and Token plan rows, keep tokens with different swaps in separate rows, update the reason text in en/de/fr/es; verify the card test.
