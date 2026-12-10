## Why

On a phone, some pages stack up to four navigation layers: the 80px header with a description line, the section tab row, the page's own tabs and (on a Legendary Event) the lane picker, over an 84px bottom bar. On an LE event's Teams tab the content starts 255px down an 844px screen. PostHog (Nov 10 to Dec 10) shows phones carry about 70% of sessions, the Menu is opened mostly to reach a page (80% of picks, 1.3% typed searches), and the section tab row is used heavily only on Plan and Dailies. Severyn picked a redesign from scratch mock-ups and wants a live version on staging for outside reviewers before it replaces today's phone navigation.

## What Changes

- A build-time flag, `VITE_MOBILE_NAV_V2`, set to `true` only in `apps/web/.env.staging`. With it off (production, local dev), the phone navigation is unchanged.
- **Header (V2)**: one 4rem row. A ☰ button at the left opens the existing Menu drawer. On a section with pages, the title is a page picker: the section name (plus the Staging badge on staging builds) over the page name and a chevron; tapping it opens a bottom sheet of the section's pages, grouped like the menu, with icons, live dots, Legendary Event dates and the current page checked. No description line. The logo shows only on Home (logo, "Home", Beta badge, no picker) and for guests.
- **One tab row**: the section tab row stays under the header only on a page without its own top-level tabs. A page whose top-level tab strip is marked (`PageTabsList pageLevel`, the Library unit tabs) drops it, and the picker covers its siblings.
- **Bottom bar (V2)**: five slots, Home · LE · Sync · Plan · Dailies, lucide glyphs (Trophy for LE), Sync in the centre with its status ring. Create goal leaves the bar; the Goals toolbar shows Create goal on phones again and the Menu keeps it as a chip. Guests get Library · Sign up · My Game. Short bar labels (`nav.barSync`, `nav.barDailies`, `nav.barLegendaryEvents`) fit French and Spanish.
- **Analytics**: a declared `mobile_nav_tapped` event (target, nav version) for bottom bar slots, the Menu button and the page picker, on today's bar too, so production starts measuring Create goal and Sync taps now.
- Shell tour copy for the V2 header and bar in en/de/fr/es.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-navigation`: the flagged V2 phone header, page picker, one-tab-row rule and five-slot bar.
- `product-analytics`: phone navigation taps are a declared event.

## Impact

- `apps/web`: `app/layout` (new `mobile-header-v2`, `mobile-page-picker`, `mobile-bottom-nav-v2`, `mobile-menu-drawer`, `mobile-nav-actions`, `mobile-nav-analytics`; `mobile-layout` branches on the flag; `mobile-layout.css` header heights), `shared/config` (`isMobileNavV2Enabled`), `shared/ui` `PageTabsList` (`pageLevel`), `shared/analytics` (new event), `shared/tour` general tour, Goals toolbar and tour, the pages with top-level tabs, `nav.*` and tour copy in en/de/fr/es, `.env.staging`, `vite-env.d.ts`. No API change.
