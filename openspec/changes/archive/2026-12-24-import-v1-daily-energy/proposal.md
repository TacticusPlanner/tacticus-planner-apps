# Import V1 daily energy

## Why

Import from V1 leaves the account on 288 energy a day whatever the player used in V1, so V2 finish dates look longer than V1's (#961).

## What Changes

- The import page and onboarding get a "Daily energy" part (the API's `planningSettings`). It is checked in onboarding and unchecked on the import page, like the other parts.
- The result says when V1's amount was moved to the closest one the planner offers.

## Impact

- Specs: `v1-profile-import`.
- Needs the `tacticus-planner-api` change of the same name deployed first. Against an older API the part is ignored and gets no row.
