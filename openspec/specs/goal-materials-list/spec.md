# goal-materials-list Specification

## Purpose

Defines the materials list of a single goal: which goals offer it, what it shows, how it shares the owned stock with the user's other goals, and how a material leads to where to farm it.

## Requirements

### Requirement: A goal that needs upgrade materials opens its materials list

A Rank goal, an Upgrade goal and a Machine of War's Ability goal SHALL offer "Materials", right after Edit in the goal's "…" menu in both views. It SHALL open a read-only dialog titled with the unit's name, and closing it SHALL return focus to the menu button. A Reached goal and any other goal type SHALL NOT offer it.

#### Scenario: Opening the list from the menu

- **GIVEN** an Active Rank goal for Incisus in the Cards view
- **WHEN** the user picks Materials in its "…" menu
- **THEN** a dialog titled "Materials for Incisus" lists the goal's materials

#### Scenario: A goal without upgrade materials

- **GIVEN** an Ascension goal
- **WHEN** the user opens its "…" menu
- **THEN** the menu has no Materials item

### Requirement: The list shows every material the goal needs

The list SHALL show each upgrade material with its icon, name, the pieces the goal holds out of those it needs, and how many are missing or that it is ready. Rows SHALL be grouped by rarity, highest first, the most missing first in a group. When the goal needs crafted upgrades, a Base / Crafted control SHALL switch between the materials to farm (the default) and the upgrades to craft. "Missing only", off by default, SHALL hide ready materials without changing the "N of M ready" count. The goal's XP books, gold, badges and components SHALL follow the materials.

#### Scenario: Missing only

- **GIVEN** a goal with 29 base materials, 4 of them ready
- **WHEN** the user turns on Missing only
- **THEN** 25 rows are listed and the count still reads "4 of 29 ready"

#### Scenario: A goal another goal covers

- **GIVEN** a goal whose upgrades a goal ranked ahead already covers
- **WHEN** the user opens its list
- **THEN** it says that a goal ranked ahead already covers everything this one needs

### Requirement: The list counts the stock the way the plan does

An Active goal's figures SHALL come from the plan, which gives the stock to goals in priority order, so no piece counts for two goals. A row still missing pieces SHALL say how many more are in stock but used by goals ranked ahead. When goals ranked ahead for the same unit already cover some or all of the goal's upgrades, the dialog SHALL say so. A Paused goal SHALL be worked out alone against the whole stock, its XP books and gold included, and the dialog SHALL say so.

Worked example: 9 Special Issue Ammo are owned. The first goal takes 7, so a second goal that needs 12 shows 2 / 12, 10 missing and "7 more in stock, used by goals ranked ahead".

#### Scenario: Two goals need the same material

- **GIVEN** two Active goals that each need 2 of a material, with 3 owned
- **WHEN** the user opens the lower-priority goal's list
- **THEN** the material shows 1 / 2 and 1 missing

#### Scenario: A paused goal

- **GIVEN** a Paused goal that needs a material an Active goal also needs
- **WHEN** the user opens the paused goal's list
- **THEN** every owned piece counts toward it, up to its need

### Requirement: A base material opens where to farm it

Pressing a base material SHALL open its material details under the row: the same details Raids shows, with its campaign nodes and other sources, marked as covering all the user's goals. One row SHALL be open at a time. It SHALL show those sources even when the plan has nothing to farm. A crafted upgrade SHALL NOT open anything, since it is not farmed.

#### Scenario: Opening a second material

- **GIVEN** a material's details are open
- **WHEN** the user presses another base material
- **THEN** the first closes and the second opens
