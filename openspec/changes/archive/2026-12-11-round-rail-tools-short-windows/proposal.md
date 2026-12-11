## Why

Tester feedback on the new desktop rail (Dec 11 2026, relayed by Severyn): Ragnar wants Tour, New goal and Sync back as round buttons, set apart from the oval section entries; nazlurf found the rail scrolls, with a visible scrollbar, on short-but-wide windows (a 768px laptop with browser bars leaves about 650px). Severyn picked round tools with labels (2A) and a hidden scrollbar plus compact mode on short windows (3A + 3B).

## What Changes

- Tour, New goal and Sync become 40px round buttons with their label below; sections keep the 56×32 oval pill.
- On windows 800px (50rem) tall or less, the rail goes compact: tighter spacing, and the three tools' labels become screen-reader only (tooltips still name them). The signed-in rail then fits from about 640px of window height (production, without UI Kit).
- The rail never shows a scrollbar; if it still overflows it scrolls by wheel/touch and its bottom edge fades.
- New shared CSS: a `short` custom variant (`max-height: 50rem`) and a `fade-b` utility.

## Impact

- `apps/web`: `shared/ui/nav-rail-item.tsx` (`shape`), `app/layout/desktop-rail.tsx`, `widgets/account-menu/ui/player-data-sync-button.tsx`; `packages/ui` `globals.css`.
- Spec: `app-navigation` (desktop global bar / rail requirement).
