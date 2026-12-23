## Why

During Lysander run 2 "Create a team to get a token plan" was the Next token card's most common empty state (478 players in a 20% sample, against 836 who saw a token). Its one button leads to an empty Teams section, where the player has to build a team by hand. The planner can already work out good teams from their roster (Suggest teams), so the first plan can be one tap away.

## What Changes

- Before the event has a team, the Next token card shows the best suggested team of each lane, with one button that saves them all and one that opens the 1-click plan wizard.
- Without a suggestion (no synced roster, nothing that scores), the card leads to the plan wizard, with Create team beside it.
- The plan wizard's opened event knows the run tab as its source (`run`).

## Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: the Next token card's empty state without teams, and the suggested first teams.

## Impact

- `apps/web`: the Next token card takes the page's state for an event without teams; a starter teams model and component in `pages/legendary-events`; `starterTeams` strings in en/de/es/fr. No API change: teams are saved through the plan's write queue, reported as `legendary_event_team_created` from a suggestion.
