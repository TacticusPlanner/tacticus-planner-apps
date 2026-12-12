## Why

Players want to show their roster to a guildmate or a coach without making them sign in (UserJot REQ-277, apps#992). V1 had a share link; V2 has none. The API now has general share links, roster first (tacticus-planner-api#340).

## What Changes

- Collection gets a **Share roster** button (signed-in, once a roster is synced). Its dialog creates the link, copies or natively shares it, creates a new link (the old one stops working at once) and turns it off. Each step that breaks an existing link asks first.
- A new public page `/shared/roster/:token` shows the owner's live roster (latest sync) in the Collection's Cards and Roster views, read-only, with search, sort, filters and Owned only. Quick filters and team filters are hidden: they read the visitor's own data. No sign-in is needed. The page sets `noindex`.
- An unknown or turned-off link shows "This link doesn't work"; a rate-limited read says when to try again; other failures offer Retry.
- An unauthenticated API client (`publicApiClient`) for anonymous reads.
- Three declared events: `roster_share_link_created`, `roster_share_link_copied`, `roster_share_link_turned_off`.

## Impact

- `apps/web`: `entities/account` (share-link API, queries, URL helpers), `shared/api` (public client), `pages/my-game` (share dialog and button, shared roster page, Collection units extracted to `collection-units.tsx`), `app/routes` and `app/layout` (route and title), `shared/analytics`, `common` locale strings (en, de, fr, es).
- API contract: `openapi/api.json` re-pinned to the API release with share links.
- Specs: `roster-share-link` (new), `product-analytics` (new requirement).
