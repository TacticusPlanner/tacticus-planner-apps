## Why

The Hero Release Event tab of a 1.45 event answers "which tier will I reach", but a review on Dec 22, 2026 found wrong numbers and few next steps. Every past event showed 1.45 numbers it never had, the same 5,000 points read as 70,000 on day 1 and less each day after, the currency of the chain that starts with unlocking the hero counted before the unlock (Free outside the top 25,000 showed 9,000 points for the unlock instead of 11,000), and Bonus Delivery counted 10 currency per payout instead of 5. The page also had no target, no way to mark a step done where it is shown, and nothing to do before the start. The next event (Reszan) starts on Dec 27, 2026. The Get ready part answers UserJot REQ-218 (apps#727).

## What Changes

- **Right numbers.** Events from before game update 1.45 show their header and a note instead of numbers. The pace is measured from when the points were entered, and points entered on days 1 and 2 set no pace. The hero's own chain counts once the event reaches the unlock. Bonus Delivery pays 5 per payout. In the last two days only finished missions count, once the player tracks any. Presets show the price of the event's own offers.
- **Answer first.** The payoff card opens with the tier, the missing shards, Oh So Close with its price and the target; currency, crates and shards come after the inputs, with the assumptions folded.
- **Target tier.** Tapping a tier in Points needed makes it the target and shows the points (and raid energy) a day it takes, with links to the raids and Guild Raids.
- **Today can be finished.** Mark done and Mark opened with Undo. Premium chains show only once the picked spend buys them and their week has started.
- **Get ready.** From the Tournament Arena before the event: the energy to bank and its points, Arena and Guild Raid tokens to keep, and what to hold back.
- **Links.** The event's offers in the Library, the hero in the Library, and Create goal after the event.
- **Style.** One description line, game chain names, dates only in the picker, Upcoming and Past badges, currency icons, tour steps for the new cards and events for the new actions.

## Capabilities

### New Capabilities

### Modified Capabilities

- `hre-payoff`: the numbers, target, Today actions, Get ready, offers link and goal.
- `hre-mission-tracker`: the header without dates and with a Library link, old-format events, analytics events.

## Impact

- `packages/game-catalog`: `ohSoCloseOffer` prices typed (optional).
- `apps/web/src/fsd/entities/hre-mission`: `hre-payoff.ts`, `hre-rules.ts`, `hre-preset-cost.ts` (new), `hre-prep.ts` (new).
- `apps/web/src/fsd/features/hre-missions`: header, stored payoff progress (new optional fields, old saves still read).
- `apps/web/src/fsd/pages/dailies`: payoff cards under `ui/hre-payoff`, `hre-get-ready.ts`, tour.
- `apps/web/src/fsd/shared/analytics`: five new events, two extended ones. Locales en/de/es/fr. No API change.
