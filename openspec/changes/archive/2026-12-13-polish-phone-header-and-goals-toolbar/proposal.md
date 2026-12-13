## Why

Feedback on the shipped phone navigation (Dec 13): the page jumps when the phone header shrinks or grows back, the Goals toolbar shifted once Create goal came back on phones (View overlapped the project select and the filters stacked one per row), and the Home search field's placeholder differs from the Menu field it opens.

## What Changes

- The phone header keeps the 1rem it gives up on scroll as a bottom margin, so the content under it never moves and the page height stays the same.
- On phones, Goals' Create goal is a filled "+" icon button named Create goal and the View button is an icon (`compactView`), so the project select keeps row 1.
- The Home search field and the Menu field (and the desktop search launcher) share one placeholder, "Search units, items and pages", the wording Home had; the separate `home.phone.search` key is removed.

## Capabilities

### Modified Capabilities

- `app-navigation`: the scrolled header does not move the page.
- `goal-creation-entry-points`: the phone toolbar's Create goal is an icon button.
- `home-phone-layout`: Home search and the Menu share one placeholder.

## Impact

`apps/web` only: mobile-header.tsx, goals-create-button.tsx, goals-toolbar.tsx, home-search-field.tsx, common.json (en/de/fr/es).
