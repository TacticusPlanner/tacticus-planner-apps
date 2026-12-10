## 1. Flag

- [x] 1.1 `VITE_MOBILE_NAV_V2=true` in `.env.staging` only, typed in `vite-env.d.ts`, exported as `isMobileNavV2Enabled` from `shared/config`.

## 2. Header and page picker

- [x] 2.1 Move the Menu drawer into `MobileMenuDrawer` (trigger passed in) so the bar and the V2 header share it.
- [x] 2.2 `MobileHeaderV2`: ☰ button, page picker or Home title, logo on Home and for guests, Staging badge in the picker caption.
- [x] 2.3 `MobilePagePicker`: bottom sheet of the section's pages (groups, icons, live dots, LE dates, current page checked); focus goes to the new page's h1.

## 3. One tab row

- [x] 3.1 `PageTabsList pageLevel` marks a page's top-level strip (`data-page-tabs`); mark the LE event, Survival, Event shop, CE planner, Library Shops, Raid bosses, Tier list, Inventory, Items, Guild settings strips and the Library unit tabs.
- [x] 3.2 CSS: V2 header heights and sticky offsets; the section row hides on a page with marked tabs; the LE event page still lets the header scroll away.

## 4. Bottom bar

- [x] 4.1 Split Create goal, Sync and Sign up into slot components; `MobileNavLink` takes an icon and label override.
- [x] 4.2 `MobileBottomNavV2`: Home · LE · Sync · Plan · Dailies, guests Library · Sign up · My Game; short bar labels in en/de/fr/es.
- [x] 4.3 Goals toolbar (and its tour step) shows Create goal on phones under V2.

## 5. Analytics, tour and tests

- [x] 5.1 Declared `mobile_nav_tapped` event (target, `nav_version`) on both bars, the Menu button and the page picker.
- [x] 5.2 V2 copy for the shell tour's header and bar steps.
- [x] 5.3 Tests: V2 bar order (signed in, guest), header Menu button, Home header, section title, guest logo, page picker groups/current page/navigation, tap events on both bars, analytics capture.
