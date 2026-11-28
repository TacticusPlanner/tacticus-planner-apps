## Context

See proposal.md. `/guild/settings` holds only the key card. `GuildRegisteredView` passes the guild through outlet context. The guild chunk carries a bundle constraint: the settings route ships inside the Guild page chunk (see `pages/guild/route.tsx`). Guild strings live in the `common` namespace under `guild`.

## Goals / Non-Goals

**Goals:** one list and one set of actions for both layouts; no new route.

**Non-Goals:** V1 parity, as V1's override editor kept API keys and is not ported.

## Decisions

### 1. Ownership

- `entities/guild`: requests, types, the `guildQueries.players()` query, and an invalidation helper for players and current guild.
- New feature `features/guild-players`: the Players card and its dialogs, exported through its public API and used by `pages/guild`.
- `pages/guild`: the claim notices, as they belong to the page only.

A feature keeps the settings route small and lets the later performance pages reuse the name editor without importing a page.

### 2. One derived row model

A pure function maps each API player to `{ label, status, actions, warning }`. The table and the cards render that model, and Confirm all's preview filters the same rows, so the two layouts cannot disagree.

### 3. Desktop and mobile

The Members tab needs no change of its own: the API's `displayLabel` already puts the assigned name first.

Desktop is a table whose Actions column holds Set name, which opens the name field in place, beside Confirm and Reject. Mobile is a card per player with the actions in a full-width row and the name edited in a dialog, because an inline field with three buttons does not fit. Tour targets differ: `guild-players-table` and `guild-players-cards`; both steps are optional, since most callers see neither.

### 4. State

Drafts live in the card, keyed by `playerId`, so a refetch does not drop them. Nothing is optimistic: a claim decision is shown only after the server confirms it.

### 5. Contract

Types come from the generated schema of the companion API change `guild-raid-members`. Issue codes used: `guildVerificationRequired`, `guildClaimChanged`.

## Risks / Trade-offs

- [The list can hold 80 or more players] → former players are collapsed and rendered only when opened.
- [The settings chunk grows] → the bundle budget script runs in the gates; if it fails, lazy-load the feature from the settings route.
- [A long-open screen decides on an outdated claim] → the server's `guildClaimChanged` check.
