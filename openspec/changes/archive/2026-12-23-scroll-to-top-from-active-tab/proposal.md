## Why

On phones, 33 players in 8 days tapped a bottom bar tab three or more times within a second (`rage_tap`), mostly the tab of the section they were already in. That tap did nothing they could see: it only reopened the section's first page, without any change when they were on it.

## What Changes

- **Tapping the open section's tab scrolls the page back to its top**, like the tab bar of a phone app. It glides, or jumps when the player prefers reduced motion.
- **From the top of another page of the section, the tap opens the section's first page.** On the first page's top it does nothing, and no longer adds the same page to the history again.
- The back-to-top button follows the reduced motion preference too.

## Capabilities

### New Capabilities

### Modified Capabilities

- `app-navigation`: what a tap on the bottom bar's open section does.

## Impact

- `apps/web/src/fsd/app/layout`: `mobile-nav-link.tsx`, `scroll-to-top-button.tsx`, new `scroll-page-to-top.ts`.
- `mobile_nav_tapped` is reported as before. No API or locale change.
