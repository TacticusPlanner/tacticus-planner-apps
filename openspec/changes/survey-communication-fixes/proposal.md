## Why

The December 2026 V2 survey showed three communication gaps. Players don't see what changed after a release unless they find "Changelog" in the account menu (C1). Replies and status changes on their own feedback stay hidden behind a dot that opens the changelog list (C4). And players arriving from V1 don't know they need a new sign-in, that Google or email works, or that their V1 data can be imported without touching V1 (A2).

## What Changes

- **C1a.** Home shows the newest changelog post as a card for two weeks after it is published: title, release date, the post's opening text and "Read the full changelog", which opens the post in the widget through the existing `?changelog=<id>` link. Dismissing or opening it hides it on that device until a newer post. The post comes from the public updates feed the Changelog entry point already reads, now in `shared/userjot`.
- **C1b.** The "Changelog" label becomes "What's new" (account and guest menus, the feedback button while the dot shows), search gets a "What's new" action (keywords changelog, updates, release notes, patch notes) that opens the Updates list, and the desktop tour's feedback step mentions it.
- **C4b.** Once the newest post has been opened (from Changelog, the Home card or a `?changelog=` link), a dot that stays lit opens the widget's Notifications instead of the Updates list. This amends the `focus-userjot-entry-points` scenario "A dot that stays lit opens the list", which is not archived yet, in place.
- **A2a.** The landing page adds a "Sign in with Google or email" trust point and, for signed-out visitors, a "Coming from V1?" section: new sign-in (no Microsoft account needed), Import from V1 during setup, V1 unchanged, and a collapsed "What gets imported" list built from the import's own part list.
- **A2c.** The Import from V1 setup choice and step add "Nothing in V1 changes."

## Capabilities

### New Capabilities

- `home-whats-new`: the Home card for the newest changelog post.

### Modified Capabilities

- `landing-page`: a sign-in trust point and the "Coming from V1?" section.
- `userjot-widget`: "What's new" naming and search action; Notifications for a dot that stays lit (via `focus-userjot-entry-points`).

## Impact

- `apps/web`: `shared/userjot` (feed read and query, moved from `app/providers/userjot-latest-update.ts`), `pages/home` (card, model, hook), `pages/landing`, `app/layout/use-quick-actions.ts`, `app/providers/userjot-provider.tsx` (a `?changelog=` link counts as opened), a `whatsNewUpdate` field in the `dismissed` preference record, `features/v1-import` exports its part list. Strings in en, de, es and fr. No API change.
- The feed is the same undocumented UserJot endpoint as before; any failure hides the card.
