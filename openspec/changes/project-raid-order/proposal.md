## Why

A Legendary Event team is often farmed as one block while other goals keep their order (#637).

## What Changes

- A project has its own raid order: follow the account (default), by priority, or combined.
- A combined project is farmed as one pool, at the position of its highest-priority goal. A goal in two combined projects joins the project placed first. Archived and completed projects are ignored.
- Today, Schedule, goal dates and Insights follow it.

## Impact

- The farming engine, the project form, Today, Schedule and goal estimates.
- Needs the change of the same name in `tacticus-planner-api` deployed first.
