## Why

The desktop rail hides its section names until it is expanded, and the expand/collapse toggle adds a control most people never use. Severyn asked for a rail that always shows a label under each icon (like PostHog's sidebar), and for a way to reach a section's pages while its menu is hidden. An icon-only strip for the section menu was mocked and rejected: two icon columns side by side are hard to tell apart and unlabeled page icons are hard to recognise, so the menu still hides fully and the header takes over page switching.

## What Changes

- **Rail**: one fixed 88px width, no collapse toggle and no stored rail state. Every entry (Tour, New goal, Sync, each section) is an icon in a 56×32 pill with a `text-xs` label below (Material 3 navigation rail). Labels fit in en/de/fr/es; the tour and Create goal get short labels ("Tour", "New goal") with the full names in tooltips.
- **Tooltips**: rail entries, section menu children and the section menu's collapse row all show the same tooltip: name (plus shortcut) on top, description or status below. The Ctrl/⌘B hint moves from the collapse row into its tooltip so long section names keep their room.
- **Collapsed section menu**: still hides fully. The header breadcrumb's section name becomes a dropdown of the section's pages (grouped like the menu, icons, live dots, current page checked), so a sibling page is one click away without reopening the menu.
- Tour copy for the rail tools and section menu updated in every locale.

## Capabilities

### Modified Capabilities

- `app-navigation`: labelled fixed rail; shared tooltip layout; collapsed header page list; only the section menu's state is remembered.

## Impact

- `apps/web`: `app/layout` (new `desktop-rail.tsx`, `section-page-switcher.tsx`; `desktop-layout`, section menu/header, menu state hook, app shell), new shared `NavRailItem`/`NavTooltipBody` in `shared/ui`, the rail Sync button in `widgets/account-menu`, `nav.*` and tour copy in en/de/fr/es. No API change.
- The `tp.nav.primaryMenu` field is no longer read; it stays in the storage key list so the old-key migration keeps compiling.
