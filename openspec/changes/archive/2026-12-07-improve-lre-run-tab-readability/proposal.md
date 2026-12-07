## Why

On a phone the run tab's Next token card is small and busy: the battle you are supposed to play ("Alpha · Battle 5") sits in a row of small text under the team name, so it is easy to miss (UserJot: [Improve Mobile LRE Readability and Battle Visibility](https://tacticusplanner.userjot.com/feedback/p/improve-mobile-lre-readability-and-battle-visibility-2), issue #749). The December 2026 survey made LRE readability the clearest place where players still prefer V1.

## What Changes

- The Next token card leads with the battle as its title (`text-xl`, semibold) with the points beside it, then the restrictions it clears (24px icons, `text-sm` names), then the team (40px portraits, then the team name), then the clear band, Maybe flag and reason line at `text-sm`. Same order on desktop and mobile.
- Team portraits move onto the portrait ramp: 40px (`portrait-sm`) on the Next token card, 32px (`portrait-xs`) beside a team name in the Token plan.
- Up next and Token plan rows on a phone use reading size on touch (`text-base pointer-fine:text-sm`); run section headers, team headers and the Up next heading follow. The desktop grid keeps `text-sm`, which its fixed tracks are sized for.

## Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: the Next token card's reading order and sizes.

## Impact

- `apps/web`: `features/legendary-event-tokens/ui` (`NextTokenCard`, `TokenObjectives`, `TokenTeamPopover`, `BattleInfoButton`, token plan rows) and the Next token card test. No copy, data or API change.
