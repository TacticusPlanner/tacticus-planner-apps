## Why

Severyn (Dec 15 2026) asked why the Plasma damage mission swapped Corrodius into a Beta team rather than playing the Gamma Plasma team. While checking it, I found that once a play deals the damage's share of the waves, every play ties on the waves and the tie went to plan order rather than to the play dealing more damage.

## What Changes

- In the Missions order, a damage mission's damage now breaks a tie on its part furthest behind, with a weight too small to outweigh any real difference.

## Impact

apps/web features/legendary-event-tokens/lib/mission-order.ts and its test.
