## 1. Client

- [x] 1.1 Pull the API contract with the share-link endpoints; add `publicApiClient` without the bearer token
- [x] 1.2 Share-link API, query keys and hooks in `entities/account`; shared roster URL helpers

## 2. Share dialog

- [x] 2.1 Share roster button on Collection (signed-in, roster synced) opening a lazy dialog
- [x] 2.2 Create, copy, native share, new link and turn off, with confirms for the steps that break a link

## 3. Shared roster page

- [x] 3.1 Public `/shared/roster/:token` route rendering the stored roster through the Collection views, read-only, `noindex`
- [x] 3.2 Not found, rate-limited and failed states

## 4. Events and tests

- [x] 4.1 Declare `roster_share_link_created`, `roster_share_link_copied`, `roster_share_link_turned_off`
- [x] 4.2 Tests for the public client, the URL helpers and the shared roster failure and query mapping
