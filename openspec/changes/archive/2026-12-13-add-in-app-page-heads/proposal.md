## Why

Google renders JavaScript and indexes the title the app sets, and the app titled every Library entity page with its section ("Characters | Tacticus Planner"), so the per-page titles the build writes (add-search-crawl-files) were lost once the app mounted. Client-side navigation also kept the first page's canonical link, missing pages were indexable, and a unit page linked to no other unit but its list neighbours.

## What Changes

- Pages declare their own head with `usePageHead` (`@/shared/lib`): a browser title and an optional noindex. The shell and the public layout write the title, a canonical link (`VITE_SITE_URL` + path, no query) and the robots meta on every route.
- Character, Machine of War, item, NPC, campaign and Guild Raid boss/prime pages are titled like their build-time page, translated; the landing page gets a descriptive title.
- The not-found page and a missing character or Machine of War are titled "Page not found" and marked `noindex`.
- Character pages end with "More {faction} characters" links (up to 12, by name).
- The build-time landing and terms titles now match the app's.

Not changed: the shell's header stays the page's only `<h1>` (ui-style-guide rule 1); the entity name stays an `<h2>`.

## Impact

- `shared/lib/browser/page-head.ts`, `app/layout` (`use-document-head.ts`, app shell, public layout), not-found page, landing page, Library entity pages, `library.json`/`landing.json` in every locale, `scripts/seo/pages.mjs`.
