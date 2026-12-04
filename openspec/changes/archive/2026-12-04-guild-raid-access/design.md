## Context

See proposal.md for why. Guild Settings (`pages/guild/ui/guild-settings-route.tsx`) renders the Players card for managers and the API key card for everyone, inside `GuildRegisteredView`'s outlet. Preferences are toggled through `entities/planning-setting` (`hasPreference`, `withPreference`, `usePlanningSettings`), as `features/legendary-event-plan/model/use-show-paid-options.ts` does. The API change `guild-raid-access` adds `raidAccess`, `callerRaidAccess`, `PUT guild/raid-access` and the `GuildRaidHideReadiness` preference.

## Goals / Non-Goals

**Goals:** set and read the levels; the readiness opt-out; a privacy notice that matches the API.

**Non-Goals:**

- The Guild Performance tabs and the requests for hits and summary (Slice 5).
- Showing readiness (Slice 6).
- A V1-parity checklist: no V1 page is reimplemented here, as V1 has no access levels.

## Decisions

### One feature slice, `features/guild-raid-access`

- **Card:** `GuildRaidAccessCard` takes the guild and an `onGuildUpdated` callback, like the key card.
- **Hook:** `useGuildRaidAccessForm` owns the save-on-change (the style guide saves planner settings as they change, with no Save button), the Members `WholeGuild` confirmation before that save, and putting the previous level back on failure.
- **Switch:** `GuildRaidReadinessSwitch` and `useRaidReadinessShare` (a copy of `useShowPaidOptions`'s shape) live in the same slice.

The page only places them. The request and types go in `entities/guild`. Pages never import features from each other, and no sibling feature imports these.

_Alternative:_ putting the switch in `entities/planning-setting` would make an entity know about guilds.

### Read-only and editable in one card

Everyone sees the same card. The controls only appear when `canManageMembers` is true. This means a level change is visible to members right away, and a leader's view never differs from what members are told. The level names live in one map in the feature's model, shared by the read-only text and the select options.

### Same layout on desktop and mobile

The card holds two short selects and a sentence, which fit a phone. The layout reflows and doesn't branch, so the tour targets are the same on both: `guild-raid-access` and `guild-raid-readiness`.

### After saving, the guild comes from the response

The 200 response carries `raidAccess` and `callerRaidAccess`. The card merges them into the guild through `onGuildUpdated`, so the page needs no refetch, and the next `GET guild` agrees.

## Risks / Trade-offs

- [A leader opens Members to Whole guild by mistake] → a confirmation names the effect, and the change can be undone at once. Hits already read cannot be recalled, and the confirmation says so.
- [The switch promises something not yet shown] → its text says the guild will see readiness in a later update.

## Migration Plan

Merge after the API change. Pin `api.ref` to its merge SHA; CI rejects `local`.
