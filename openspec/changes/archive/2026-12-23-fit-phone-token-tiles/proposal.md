## Why

On the phone Home, Right now is a sideways carousel of wide chips, so only about two and a half of the five tokens show without scrolling ([Fit All Token Timers Onscreen](https://tacticusplanner.userjot.com/feedback/p/fit-all-token-timers-onscreen), [Restore Token Overview on Homepage](https://tacticusplanner.userjot.com/feedback/p/restore-token-overview-on-homepage), issue #1133). Before the new phone Home, all five showed at once.

## What Changes

- Right now on phones is one row of five equal upright tiles: ring, short name, count, then Capped, Ready or the countdown. Nothing scrolls.
- The tiles use one-word names (Arena, Raid, Bombs, Onslaught, Salvage) so they fit a 360px phone; screen readers still get the full names.
- `home_carousel_scrolled` no longer has `rightNow`, which is not a carousel any more.
- Unchanged: capped tokens first, the capped count beside the heading, which tiles open a page, and the desktop Home.

## Capabilities

### New Capabilities

### Modified Capabilities

- `home-phone-layout`: Right now is a row of tiles, not a carousel.
- `product-analytics`: `home_carousel_scrolled` covers quick links and events only.

## Impact

- `apps/web/src/fsd/pages/home/ui/phone/right-now-token-chips.tsx`, new `home.phone.tokenLabels` copy, and the phone tour's Right now step. The section is about 56px taller.
