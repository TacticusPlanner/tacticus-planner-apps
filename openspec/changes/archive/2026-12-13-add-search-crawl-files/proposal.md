## Why

An SEO and AI search audit (Dec 13 2026) found that every V2 route serves the same 4.5 KB `index.html`: a boot spinner with no text. Crawlers that don't run JavaScript, which includes most AI crawlers and agents, see an empty site. `/robots.txt`, `/sitemap.xml` and `/llms.txt` don't exist and return the SPA's HTML with status 200, staging is an indexable copy of production, and the ~670 public Library pages have no per-page title, description or canonical in their HTML. Severyn approved the crawl-basics fix on Dec 13 2026, with V2 staying on `new.tacticusplanner.app` (no apex cutover yet) and every crawler allowed.

## What Changes

- **Post-build step** (`apps/web/scripts/seo-files.mjs`, run by CI's deploy builds after the bundle budget): reads the live game catalog and writes into `dist/`:
  - `robots.txt`: production allows every crawler, disallows the sign-in-only sections and names the sitemap; staging disallows everything.
  - `sitemap.xml`, `llms.txt` (llmstxt.org format) and `llms-full.txt` (every character and Machine of War as plain text), production only.
  - One `index.html` per public route (landing, privacy, terms, Library lists, and every character, Machine of War, item, NPC, campaign and Guild Raid boss or prime page) with its own title, description, canonical, Open Graph and Twitter tags, JSON-LD (`WebApplication` + `WebSite` on the landing page, `BreadcrumbList` on entity pages) and a short text summary inside `#root`, which React replaces when it mounts.
  - Staging adds a global `X-Robots-Tag: noindex, nofollow` header.
- **`VITE_SITE_URL`** in `.env.production` (`https://new.tacticusplanner.app`), `.env.staging` and `.env.example`: the address canonicals and crawl files name.
- **Static Web Apps config**: missing `.txt`, `.xml`, `.json` and `.webmanifest` files return 404 instead of the SPA; `.webmanifest`, `.txt` and `.xml` get their MIME types.
- **`index.html`** defaults: `robots` meta, a 1200×630 share image (`public/og-image.png`) and a large Twitter card.

## Capabilities

### New Capabilities

- `search-crawl-files`: the crawl files and per-route static pages a deployment serves.

### Modified Capabilities

None.

## Impact

- `apps/web`: new `scripts/seo-files.mjs` and `scripts/seo/pages.mjs` (+ test, collected by Vitest's node project), `public/og-image.png`, `public/staticwebapp.config.json`, `index.html`, `.env.*`, `package.json` (`seo:files`), `vite.config.ts` (test include).
- `.github/workflows/_build-web.yml`: "Write crawl files" step for deploy builds; a ref without the script deploys without it.
- About 670 more HTML files (~8 MB) per deploy. No API change; the step reads the public catalog endpoints.
