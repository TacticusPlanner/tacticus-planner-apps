# project-raid-order Specification

## Purpose

Defines the raid order a project can have of its own, how a combined project is farmed beside other goals, and how Raids and Schedule show it.

## Requirements

### Requirement: A project can have its own raid order

A project SHALL hold a raid order, set in its Create/Edit form and stored with the project, for the Default project too:

| Raid order      | How the project's goals are farmed                                                             |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Same as account | by the account's raid order (`plan-raid-settings`); the default                                |
| By priority     | each goal on its own, in priority order, also while the account's order is Combined            |
| Combined        | as one block: one list of what they still need, longest to finish first, among the other goals |

- A block SHALL take its turn where its highest-priority goal that still has a material to raid for stands in the account-wide goal order. A goal that only waits for Onslaught or shop shards SHALL NOT pull its block ahead. Goals outside it keep their own turns.
- While the account's order is Combined, the goals that follow it SHALL form one block of their own.
- A goal in several projects SHALL follow the first project, in the order of the Projects list, whose raid order is not Same as account. A plan scoped to one project SHALL ask that project first. Archived projects SHALL NOT count. The form SHALL say so in an info popover beside the order's one-line hint while the project has its own order.
- Today and Bonus raids, Plan > Schedule, the Home raids widget, goal and project dates, Plan > Insights and the estimates in the goal forms SHALL follow it. A new goal's estimate SHALL use the projects selected in the form, and the Legendary Event plan wizard's dates the existing project it files the goals in. While the projects cannot be read they SHALL show the failed read, not a plan without the projects' orders.
- The HSE and HRE tabs' tie-breaks SHALL keep following the account's order.
- While the raid order chip on Dailies > Raids is on, every goal SHALL be planned its way for the visit, also those in a project with its own order.

#### Scenario: One combined project

- **GIVEN** the account's order is By priority, goals A (priority 1) and C (priority 3) are in a Combined project and goal B (priority 2) is not
- **WHEN** today's energy is planned
- **THEN** it goes to the materials of A and C first, longest to finish first, and to B once A and C take no more
- **AND** once A needs nothing more, B comes before C

#### Scenario: A goal that only waits for shards

- **GIVEN** a Combined project whose first goal (priority 1) only waits for Onslaught shards and whose other goal (priority 3) needs raids, and goal B (priority 2) outside it
- **THEN** B is farmed before the project's block

#### Scenario: By priority inside a Combined account

- **GIVEN** the account's order is Combined and one project is By priority
- **THEN** that project's goals are farmed one by one at their own priority, and the other goals share one list

#### Scenario: Goal in two projects

- **GIVEN** a goal in a By priority project placed above a Combined project
- **THEN** the goal is farmed on its own

#### Scenario: The chip for one visit

- **GIVEN** the account's order is Combined and one project is By priority or Combined
- **WHEN** the player turns on the By priority chip in Raids
- **THEN** Raids and Schedule plan every goal on its own, in priority order, and goal dates stay as they were

#### Scenario: Every goal is in the project

- **GIVEN** all goals of a plan are in one Combined project
- **THEN** the plan, its counts and its list are those of an account whose order is Combined

### Requirement: Raids and Schedule show a combined block

While a plan has a block beside other goals, Dailies > Raids SHALL show the block as one group headed by the project's name and color and "Farmed as one list", placed where the day's energy reaches it, with its materials longest to finish first and each count covering the block's goals. The block of a Combined account SHALL be headed "Combined goals".

On Plan > Schedule, a cell raided for a block SHALL count every goal of the block and stand at the block's place, and one line below the toolbar SHALL name the combined projects, and "Combined goals" for the block of a Combined account. Today's plan SHALL say that some goals are combined.

#### Scenario: Combined project on Raids

- **GIVEN** "Guild raid team" is Combined and two of its goals need 12 and 13 of a material the player holds 5 of
- **THEN** Raids shows one group "Guild raid team" with that material once, reading 5/25, and no headers for its goals

#### Scenario: The same count on Schedule

- **GIVEN** the plan above
- **THEN** Schedule's Today cell for the material reads 5/25, and the line below the toolbar names "Guild raid team"
