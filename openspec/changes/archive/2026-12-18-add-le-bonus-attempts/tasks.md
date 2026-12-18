## 1. Logic

- [x] 1.1 Add `clearChance` to the clear estimate (50% / 90% / 10% at the likely / sure / stretch ratios) with tests.
- [x] 1.2 Add `tokensPastDepth` and `bonusAttempts` (rank by points × chance, one per battle, skip missed battles) with tests.
- [x] 1.3 Build `bonus` on the token plan view when the teams have nothing left and the Now run has spare tokens; pass the estimator's chance and the remembered misses.
- [x] 1.4 Add the `pastEstimate` push to Close the gap (after the other kinds, by gain × chance, never a missed battle) with tests.

## 2. UI

- [x] 2.1 Show the best bonus attempt on the Next token card with its chance, reason and Didn't clear, and up to two other tries.
- [x] 2.2 Remember Didn't clear per device, event and run with an Undo toast, and log it as a token result.
- [x] 2.3 Show "Past the estimate" pushes with the dice icon and chance in Close the gap, and in its legend.
- [x] 2.4 Add the strings in en/de/es/fr and the card, gap and memory tests.
