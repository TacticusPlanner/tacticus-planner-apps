## ADDED Requirements

### Requirement: Season fit can measure against the next Legendary Event

The Next Legendary Event option SHALL measure goals against one run: the earliest announced run start, across every catalog Legendary Event, that is after now. A run that has started SHALL be skipped, so while a run is live the option measures against the one after it. Estimated run starts SHALL NOT be used.

- Assumption: a run lasts 7 days from its start, and runs of different events do not overlap.

Once that run is known the option SHALL be named "Next LE · <name>" with the event's unit portrait and localized name, in the list and on the trigger. When no later run is announced it SHALL be named "Next Legendary Event" and be disabled with the reason "Not announced yet"; a stored choice then behaves as Off. While the catalog loads, and on a catalog read failure, it SHALL be disabled without a reason and behave as Off.

With the option on, each eligible goal (Season fit's rule) SHALL show the same label, tooltip and accent as `project-deadline-fit` defines for a run ("Fits", "During event", "Misses by N d"), and with Group None the list SHALL show that capability's start and end dividers. This applies in Table and Cards view and in mobile reorder mode, and the labels and dividers SHALL follow the new estimates after a goal is moved. The deadline header SHALL NOT render for this option.

#### Scenario: Next run across events, worked example

- **GIVEN** now is 2026-12-23T12:00Z, Lysander's run 2 started 2026-12-13T00:00Z, and Farsight's run 3 is announced for 2027-01-17T00:00Z
- **WHEN** the user picks "Next LE · Farsight" on `/plan/goals`
- **THEN** the run is 2027-01-17T00:00Z to 2027-01-24T00:00Z
- **AND** a goal with Done By Jan 16 has completion instant 2027-01-17T00:00Z and shows "Fits"
- **AND** a goal with Done By Jan 20 (2027-01-21T00:00Z) shows "During event"
- **AND** a goal with Done By Jan 30 (2027-01-31T00:00Z) shows "Misses by 7 d", ceil(Jan 31 - Jan 24)
- **AND** the dividers read "LE · Farsight starts Jan 17. The next goal finishes during the event." and "LE · Farsight ends Jan 24. The next goal finishes after it."

#### Scenario: A run is live

- **GIVEN** Lysander's run 2 is live (2026-12-13 to 2026-12-20) and Farsight's run 3 is announced for 2027-01-17
- **WHEN** the user opens the Season fit select
- **THEN** the option reads "Next LE · Farsight"

#### Scenario: No later run is announced

- **GIVEN** the last announced run of every event has started
- **WHEN** the user opens the Season fit select
- **THEN** "Next Legendary Event" is disabled with "Not announced yet", and the goals show no fit if it was the stored choice

#### Scenario: Mobile reorder mode

- **GIVEN** the option is on below 768px
- **WHEN** the user turns Reorder on
- **THEN** each reorder card keeps its fit label and accent and the dividers stay between the cards

## MODIFIED Requirements

### Requirement: Season fit is a Goals view option

The Goals page SHALL offer a **Season fit** select with the options Off, Battle Pass, Guild Raid, Guild War and Next Legendary Event, defaulting to Off. The choice SHALL be persisted per browser, SHALL survive navigating away and a reload, and SHALL apply on the unscoped Goals page and in a project scope without a target (`?project=`). It SHALL NOT be URL state and SHALL NOT affect Dailies, Schedule or Insights.

In a project scope with a target, the select SHALL add a first option, **Project deadline**, chosen by default, which applies the project's deadline fit (`project-deadline-fit`). Choosing another option SHALL apply that mode instead and hide the deadline fit. This targeted choice SHALL be persisted per browser apart from the unscoped choice; changing either SHALL NOT change the other.

On desktop the select SHALL sit in the filters row after the Type and Group filters. On mobile it SHALL sit in the second control row as an icon-only trigger with an accessible name, like the other compressed filters.

#### Scenario: Choice survives reload and scope change

- **GIVEN** the user set Season fit to Battle Pass on `/plan/goals`
- **WHEN** they open an untargeted project's goals (`/plan/goals?project={id}`) and then reload
- **THEN** Season fit still reads Battle Pass and the project's goals show fit labels

#### Scenario: A targeted project overrides the select

- **GIVEN** Season fit is Battle Pass
- **WHEN** the user opens the goals of a project targeting Guild War season 29
- **THEN** the select reads Project deadline, the goals show project deadline fits, and returning to `/plan/goals` shows Battle Pass again

#### Scenario: A targeted project switches the deadline off

- **GIVEN** a targeted project's goals with Project deadline chosen
- **WHEN** the user picks Off in the Season fit select
- **THEN** no deadline header, fit label or divider is rendered, a reload keeps Off for targeted scopes, and the unscoped choice is unchanged

#### Scenario: Off shows nothing

- **WHEN** Season fit is Off and the scope has no project target
- **THEN** no fit label, accent or divider is rendered and the list matches today's Goals page

#### Scenario: Mobile control

- **WHEN** the Goals page renders below 768px
- **THEN** the Season fit trigger is an icon button named "Season fit" in the second control row, and choosing a mode from it updates the cards
