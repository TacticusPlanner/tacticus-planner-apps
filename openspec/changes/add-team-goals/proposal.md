## Why

Players plan goals around their teams, but the Teams page had no way to do it: they had to find each unit again in Collection, select them and create goals there (REQ-247, #913).

## What Changes

- Each team on My Game › Teams gets a **Create goals** icon button next to Edit and Delete, on cards, table rows and phone rows.
- It opens the bulk goal dialog Collection's select mode uses, listing the team's characters (core then flex) and then its Machines of War, with each owned unit's synced values and each unowned unit's starting values. A team's Incursion MoWs are the Incursions it is for, not members, so they are left out. Removing a unit changes only the dialog's list.
- The button is hidden until the roster has synced (every unit would otherwise read as not owned) and is unavailable, with a reason, for a team with no units.
- A run reports `team_bulk_goals_created` with the same counts as Collection's `collection_bulk_goals_created`.
- The tour's team step mentions Create goals.

## Capabilities

### Modified Capabilities

- `personal-teams`

## Impact

- `apps/web`: `pages/my-game` Teams page and its model (`team-goal-units`), `features/goal-planning` bulk dialog (`source` prop for analytics), analytics events, `teams` copy in every locale. No API change.
