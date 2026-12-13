## Why

The V2 phone navigation (apps#1056) ran on staging behind `VITE_MOBILE_NAV_V2`. A second round of mock-ups, backed by PostHog (phones, 30 days), changed it before release: 91.7% of phone sessions stay inside Home, Dailies, Plan and Legendary Events; Dailies and Plan trade 22.8k hops; Sync is the most tapped bar action (63% of users); typed Menu searches are 1.2% of opens. Severyn approved the final mock-ups on Dec 13 2026 and asked to drop the flag and the old phone navigation and ship it in the next production deploy, together with a new phone Home (search, quick links, carousels).

## What Changes

- **No flag**: `VITE_MOBILE_NAV_V2` and `isMobileNavV2Enabled` go; every build gets the new phone navigation. The V1 phone header and six-slot bar are deleted. Desktop is unchanged.
- **Bottom bar**: a floating pill with Home · Plan · Dailies · LE (Dailies in the middle of the screen, LE opens the running event or All events), and a separate round More button at its right that opens today's Menu sheet. A floating Sync button (status disc, countdown ring, cooldown) sits above the bar at the right; a guest gets a Sign up button there and the same four sections (sign-in-only ones lead to the sign-in prompt). Floating action bars and the back-to-top button move clear of it.
- **Header**: Home shows the logo and Beta (Staging) badge, then Feedback, What's new (with the unread dot), the page tour and the account avatar. A section page shows the page picker (section over page name) with the section's actions, Feedback and the page tour; the account is on Home. The ☰ button goes (More opens the Menu). Once the page scrolls, the 4rem row shrinks to 3rem and the section caption hides. The avatar loses its unread dot (What's new carries it).
- **Phone Home** (desktop Home unchanged): a search field that opens the Menu with its field focused; quick links (three pages per Menu section in Menu order, fixed, ranked from phone Menu picks: My Game, Plan, Guild, Library); one notice at a time (survey, promo codes, What's new, Install app); Right now as a carousel of token chips with a capped count; Events as a carousel (live first, then upcoming) whose cards name their planner action; a Guild card (Guild Raid tokens, Guild War phase; only rows with data, only with a registered guild); a compact Legendary Event card with the lanes side by side and the next event; the Events calendar. Daily raids and Your projects stay desktop-only (the bar's Dailies and Plan reach them).
- **Goals**: Create goal shows on the phone toolbar (the bar has no Create goal slot).
- **Analytics**: `mobile_nav_tapped` reports nav version `v3` and new targets `feedback`, `whatsNew`, `account`; new `home_item_tapped` (section, target, position) and `home_carousel_scrolled` (carousel) events, so the launch can be evaluated.
- Tour copy for the header, bar and phone Home in en/de/fr/es.

## Capabilities

### New Capabilities

- `home-phone-layout`: the phone Home's sections and their order.

### Modified Capabilities

- `app-navigation`: the shipped phone header, bar and Menu entry; no flag.
- `product-analytics`: phone navigation version and targets; phone Home events.
- `goal-creation-entry-points`: Goals shows Create goal on phones.

## Impact

- `apps/web`: `app/layout` (new `mobile-bottom-nav`, `use-header-scrolled`; rewritten `mobile-header`, `mobile-layout`, `mobile-nav-actions`; `mobile-header-v2` and `mobile-bottom-nav-v2` deleted; CSS heights), `app/providers/auth-control`, `pages/home` (new `ui/phone/*`, quick links, guild card model, next LE in the view model, token chips), `widgets/legendary-event-progress` (lane columns), `shared/lib` (navigation search request), `shared/analytics`, Goals toolbar and tour, floating bars' right margin, `.env.staging`, `vite-env.d.ts`, `shared/config`, locales. No API change.
