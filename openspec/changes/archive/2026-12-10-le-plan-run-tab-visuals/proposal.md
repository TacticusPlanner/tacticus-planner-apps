## Why

Severyn asked (Dec 10, 2026) for the visual treatment the Overview, Teams and Progress tabs got to reach the Plan and Next run tabs too, and picked option A of the mock-ups for both: the same headed sections, figure tiles with game icons, lane colours and gold reward steps.

## What Changes

- Plan: Run forecast, Upgrade impact and Token plan become headed sections with an info button (no collapsing). Run forecast shows each run as figure tiles (tokens with a bar, points, shards, chests), steps as gold chips, a run switch on phones and the Now run outlined on desktop; leftover tokens become a warning callout with Go to Teams. Upgrade impact is one card with a part per lane (lane dot, Go to Teams when a lane has no team). Token plan runs get a points bar in lane colours with gold step marks, groups get a lane-colour edge, steps become gold chips. The plan notes move to the end.
- Next run: the Next token card gets a lane-colour top edge, "Alpha · token 1 of 30", a large "Battle 12", a points pill, objective chips and the team as board tiles; Up next rows get a lane dot; the one-line run status is replaced by the Run status card (without the Reward outlook); the Last run empty note becomes one compact row.
- Tour: the Upgrade impact step targets the whole section; the Token plan step keeps the section's heading row.

## Capabilities

### Modified Capabilities

- `legendary-event-run-forecast`: Run forecast section layout.
- `legendary-event-upgrade-impact`: one section for every lane, tour target.
- `legendary-event-token-plan`: Next token card, Token plan section, Up next lane dot.
- `legendary-events-hub`: run tab and Plan order, Run status card on the run tab, tour targets.

## Impact

apps/web `features/legendary-event-tokens` (run forecast, token plan, next token card, up next), `features/legendary-event-goals` (upgrade impact), `pages/legendary-events` (event page view, tour, last run card), `shared/ui` (EmptyState compact size, PageSection header test id), legendaryEvents locales.
