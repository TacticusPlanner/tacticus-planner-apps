## 1. Flag removal

- [x] 1.1 Remove `VITE_MOBILE_NAV_V2` (`.env.staging`, `vite-env.d.ts`) and `isMobileNavV2Enabled`; delete the V1 phone header and bar and the V2 files.
- [x] 1.2 Goals toolbar and tour show Create goal on phones; tour copy uses the shipped header and bar.

## 2. Bottom bar

- [x] 2.1 `MobileBottomNav`: pill Home · Plan · Dailies · LE, round More button opening `MobileMenuDrawer`, the same bar for guests.
- [x] 2.2 `MobileSyncFab` / `MobileSignUpFab` above the bar; floating action bars and back-to-top move clear of it; `--mobile-nav-height` and clearance updated.

## 3. Header

- [x] 3.1 Home: logo, badge, Feedback, What's new (unread dot), tour, avatar; section pages: picker, actions, Feedback, tour; guests: Sign in and settings.
- [x] 3.2 Shrink on scroll (`data-scrolled`, 3rem row, caption hidden) with CSS header heights computed on `body`.
- [x] 3.3 Avatar drops its unread dot on phones.

## 4. Phone Home

- [x] 4.1 Search field opening the Menu with focus (`requestNavigationSearch`).
- [x] 4.2 Quick links (fixed, grouped, tinted), notices one at a time.
- [x] 4.3 Right now token chips with capped count; Events carousel with planner actions (Guild War excluded).
- [x] 4.4 Guild card (registered guild, rows with data); compact LE card with lane columns and the next event.
- [x] 4.5 Phone Home is its own lazy chunk; phone page tour steps.

## 5. Analytics and copy

- [x] 5.1 `mobile_nav_tapped` v3 with feedback/whatsNew/account; `home_item_tapped`, `home_carousel_scrolled`.
- [x] 5.2 en/de/fr/es strings.
- [x] 5.3 Tests for the bar, header, phone Home cards, token chips, next LE and analytics capture.
