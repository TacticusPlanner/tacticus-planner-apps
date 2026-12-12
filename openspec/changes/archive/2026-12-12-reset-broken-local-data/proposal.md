## Why

An iOS player (Chrome on iOS, so WebKit) had every Home card fail at once with "We couldn't read this data from your device." and "Couldn't load today's raids / Legendary Events / Home Screen Events". Retry did not help and the API logs were clean: the planner's IndexedDB data on the device was broken, past what the lost-connection reopen can fix. Clearing the site's data in the browser's settings fixed it. Players should be able to do that from the planner, without support or browser settings, and we should see these failures in PostHog.

## What Changes

- Every failed local read offers **Reset local data** after Retry. It is shown at once: a read only reaches its failure presentation after its own automatic retry and a reconnect, and a confirm guards the action.
- Reset confirms first ("This clears the planner's data stored on this device and reloads it from the server. You stay signed in."), closes and deletes the player-data and game-catalog databases, and reloads the page, which downloads both again. Web Storage (MSAL's sign-in cache, device preferences, on-device progress) is not touched. The app registers no service worker and keeps nothing in Cache Storage, so there is nothing else to clear.
- A delete another tab blocks does not hang the dialog: it says to close the other planner tabs, reloads by itself once they close, and offers Reload now. A delete that never answers gives up after 8 seconds with the same Reload now.
- Home's raids, Legendary Event, Upcoming events and Events calendar cards, which read the same local stores, show Retry and Reset local data under their own error line while a local read is failing. A failure from the server alone keeps the plain line.
- Two new declared events: `local_read_failed` (which reads failed and their error names, batched and once per read per page load) and `local_data_reset` (how the delete went).

## Impact

- `packages/player-data`, `packages/game-catalog`: `closePlayerDataDb` / `closeGameCatalogDb`, and the database names exported.
- `apps/web`: `shared/local-data` (reset module, failure tracking, reset flow hook), `shared/ui/local-read-failure.tsx`, `shared/analytics`, `app/providers` (query and PostHog providers), Home cards, `common` locale strings (en, de, fr, es).
- Specs: `local-data-read-state`, `product-analytics` (new requirements).
