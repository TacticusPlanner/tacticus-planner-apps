## Why

A player compared the plan wizard's Upgrades step with their Goals page and found other dates for the same upgrades: Abraxas ready Jan 9 in the wizard and Dec 23 on Goals, Aleph-Null Jan 16 and Feb 3. The wizard farmed the ticked upgrades in its own list order and left the player's other goals out, counted one day more than Goals, and dated a goal that goes further than the upgrade by the upgrade alone. Only a closed "How to read this list" said so.

## What Changes

- **A ticked upgrade shows the date, energy and scarcest resource its goal has on the Goals page**, worked out by the same engine with every other active goal, in the order Create will leave (Review's "First" or "After").
- The plan's points, teams and token plan count a ticked upgrade from that date, so one the player's order gets to too late adds nothing to the run.
- The Upgrades step says so in one line: that the dates put these goals first, or how many upgrades are too late now and would be in time if farmed first. The choice itself stays on Review.
- **First is only picked by itself when the plan adds goals.** A reopened plan whose goals all exist shows them as they stand on the Goals page.
- **Review shows its dates again.** It read every estimated goal as having no date, so it showed "N goals have no date" in place of First and After, and First was never picked.
- A goal without a date (orbs missing, something not farmable yet) shows the reason in place of a date.
- An unticked upgrade keeps the search's own estimate.

## Capabilities

### New Capabilities

### Modified Capabilities

- `legendary-event-plan-wizard`: where the ticked upgrades' dates come from, the order picked at first, and when Review warns about its points.

## Impact

- `apps/web/src/fsd/pages/legendary-events`: `model/plan-wizard` (`placed-farming.ts`, `use-placed-goals.ts`, `use-plan-draft.ts`), `ui/plan-wizard` (Upgrades and Review steps).
- `apps/web/src/fsd/features/goal-planning`: the plan insights also name each goal's scarcest resource.
- `apps/web/src/fsd/entities/goal-farming`: `scarcestResource` moved here from `features/upgrade-farming`.
- Locales en/de/es/fr. No API change.
