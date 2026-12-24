// Apart from stored-preference.ts so the test setup can clear it without importing storage-keys.ts:
// whatever the setup imports, a change to it makes `vitest --changed` run every test.

/**
 * Preference records whose last write did not land (storage blocked or full), by storage key: they
 * apply for this visit, as the in-memory fallback the spec asks for, until a later write lands.
 */
export const unsavedPreferences = new Map<
  string,
  Readonly<Record<string, unknown>>
>()
