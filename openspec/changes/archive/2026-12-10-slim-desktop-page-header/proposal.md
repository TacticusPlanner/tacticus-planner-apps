## Why

The desktop page header takes two rows (about 89px) for a title, a one-line description and a "Tour this page" button, and with the section menu hidden it mixes a small "Plan ⌄ ›" breadcrumb with a large title. Severyn asked for that area to look tidier and take less vertical space (option D1 of the header mock-ups, Dec 10 2026).

## What Changes

- The desktop page header becomes one 48px row: title (`text-xl`), the description right after it in muted text (truncated), then at the right end "Tour this page" as an icon button with a tooltip, and the page's Settings.
- With the section menu hidden, the path reads "[reopen] [section icon] Plan ⌄ / Goals" on that same row; the "›" separator becomes "/".
- The section menu's header row matches the page header's row height, so the section name and page title stay aligned.
- The phone header is unchanged.

## Impact

- `apps/web`: `shared/ui/page-header.tsx`, `shared/tour/page-tour-button.tsx`, `app/layout/desktop-section-header.tsx`, `section-page-switcher.tsx`, `desktop-section-navigation.tsx`, `desktop-layout.tsx`; one locale string in en/de/fr/es.
- Specs: `app-page-layout` (page header), `app-navigation` (description placement, collapsed path, section menu header).
- Style guide skill rule 1 (page header).
