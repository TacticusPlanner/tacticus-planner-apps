## Why

Phone feedback on the Legendary Event Overview (Dec 9 2026, before Lysander run 2): the Run status card is dense and should not lead the tab; there is no summary of the teams with a way into them; the lane summary spends a column on the lane name, says "0/18 cleared" when nothing is fully cleared and has no percentage; the roster reach line belongs with the teams; and the notes' description takes room that an info button can hold.

## What Changes

- Overview order becomes Teams overview, lane summary, notes, Run status card. The card's Go to current run button shows on phones too, now that the card is far from the tab strip.
- New Teams overview: one row per lane with its team count, how many battles its teams still have points to earn in, "No teams yet", the strongest and weakest objectives by roster potential (replacing the roster reach line, which leaves the lane summary), and per objective a chip with how many characters fit it, shaded by the strongest seven's average rank, that opens a popover listing them. A row opens Teams at that lane's Teams section.
- Lane summary: the lane name leads the figures' line, a whole percentage of points follows the points, "N fully cleared" shows only when N is above 0, and a Now / Roster potential control previews what the synced roster can still reach (a second bar colour, potential points and percentage with the gain in brackets, objectives within reach).
- Notes: the description moves into an info button beside the heading, and the save line no longer reserves height.
- The event tour visits the lane summary before Run status.

## Capabilities

### Modified Capabilities

- `legendary-events-hub`: Overview order, Teams overview, lane summary layout and potential preview, notes info button, tour order.
- `legendary-event-roster-potential`: the reach line leaves the lane summary; the Teams overview's strongest objective line takes its place.

## Impact

- `apps/web`: legendary event page view and view model (`onOpenTeams`), `LaneSummary`, new `TeamsOverview`, `PlanNotesCard`, event tour, `legendaryEvents` locales (en, de, es, fr).
