## 1. Crawl files

- [x] 1.1 `scripts/seo/pages.mjs`: routes from the catalog (same slugs as the app), per-route HTML, sitemap, robots, llms.txt and llms-full.txt; tests in `pages.test.mjs`.
- [x] 1.2 `scripts/seo-files.mjs`: loads `.env.<mode>`, the catalog and English names, writes the files; staging adds the noindex header.
- [x] 1.3 `_build-web.yml` runs it for deploy builds after the bundle budget.

## 2. Hosting and head

- [x] 2.1 `VITE_SITE_URL` in the env files.
- [x] 2.2 `staticwebapp.config.json`: 404 for missing `.txt`/`.xml`/`.json`/`.webmanifest`, MIME types.
- [x] 2.3 `index.html`: robots meta, share image, large card; `public/og-image.png`.
