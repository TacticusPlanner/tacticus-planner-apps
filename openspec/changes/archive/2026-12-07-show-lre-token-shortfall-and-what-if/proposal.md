## Why

Issue #918 (UserJot REQ-252), from Discord: on the LRE Run status card players want to see how many tokens they are short of the next unlock or star, and whether the daily ads or bonus delivery cover it, so they can decide on ads or paid tokens in time. They also want to tick the battles and objectives they expect to clear and see points, currency and tokens to the next step update live, without changing the saved plan or marks. The end-of-run token tie was fixed in #1005.

## What Changes

- Run status: "Next: <step> · T tokens short this run" (shards on a second line), with "watching the daily ads covers it" / "bonus delivery covers it" / "the daily ads and bonus delivery cover it" when the tokens the supply leaves out cover it. A step reached this run after the free tokens says "counts on A ad tokens" or "counts on bonus delivery".
- Token supply: each run also counts the ad tokens (Watch daily ads off) and bonus delivery (Show paid options on, not planned or bought) it leaves out.
- Run tab: a What if switch on the Synced progress section; ticked cells recompute the plan, forecast and Run status from a copy of the synced entry, shown in a pinned panel with before → after and Reset. Nothing is saved.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-event-run-forecast`: new Tokens short of the next step; Run forecast section's Run status step line.
- `legendary-event-synced-progress`: new What-if ticks on the run tab.

## Impact

`apps/web`: `features/legendary-event-tokens` (`token-supply.ts`, new `token-shortfall.ts`, `what-if.ts`, `token-plan-view.ts`, `current-run-outlook.ts`), the event page's Run status and progress section, and `legendaryEvents` strings in en, de, es, fr. No API change.
