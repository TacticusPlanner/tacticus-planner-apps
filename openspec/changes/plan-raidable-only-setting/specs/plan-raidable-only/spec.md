## Purpose

Defines the account setting that limits every raid plan and farming estimate to campaign battles the player can raid, so dates never rely on battles that must be fought by hand.

## ADDED Requirements

### Requirement: Raidable only is one account setting

The planner SHALL offer one on/off setting, **Raidable only**, saved to the player's account and off by default. It SHALL have the same value on every device and page. A choice of the "Raidable only" chip saved in a browser before this setting existed SHALL be ignored.

#### Scenario: Default

- **GIVEN** an account that never changed the setting
- **THEN** every planner plans raidable and manual battles alike

#### Scenario: Same on another device

- **WHEN** the player turns the setting on on a phone and then loads Plan > Goals on a desktop
- **THEN** the desktop's goal dates leave out manual battles

#### Scenario: Old browser choice

- **GIVEN** a browser that remembered the "Raidable only" chip as on before this setting existed, and an account that never changed the setting
- **WHEN** the player opens Today
- **THEN** the chip is off, and the browser's other remembered chips are unchanged

### Requirement: Every planner leaves out manual battles while the setting is on

A **manual battle** is one `daily-raids-today` marks as such: a track's next unbeaten battle, or a battle the player recorded with fewer than 3 medals. While the setting is on, a manual battle SHALL NOT be planned, priced or used for a date by any of: Today and Bonus raids, Plan > Schedule, the Home raids widget, the HSE and HRE raid lists, quest event prep, goal estimates and previews, Plan > Insights' estimates, and the Legendary Event plan wizard. Another location of the same material SHALL be used instead, including when a goal pins its farm locations: a pinned manual battle SHALL be left out and only the goal's other pinned locations used. A material with no other location SHALL have no farm location, the same as when every node is locked.

The setting SHALL NOT hide a manual battle from displays that list places rather than plan raids: material details, campaign pages, Insights' ranking of reached campaigns, and HRE's list of battles to fight by hand.

Assumptions:

- A raid needs 3 medals on the battle.
- The game's API carries no medal data. A beaten battle SHALL count as raidable unless the player recorded fewer than 3 medals for it.
- An estimate SHALL NOT assume that a manual battle becomes raidable later in the plan.
- Raids per day are limited by the battle's daily attempts and the daily energy budget.
- Items per raid are the catalog's expected drop rate, not a guarantee.

Worked example, in days from today for the whole need: Ancient Alloy (`upgArmL204`) drops in the standing campaigns only at Saim-Hann Mirror Elite 7 and 38, each 10 energy, 6 attempts a day and 0.428 expected items per raid. A goal needs 20, the player owns none, node 38 is the next unbeaten battle, daily energy is 288, no other goal uses energy and no campaign event is running.

- Off: both nodes tie on energy per item (10 / 0.428 = 23.36), so both are used: 12 raids, 120 energy and 5.136 items a day. 20 / 5.136 = 3.9, so the need is met on day 4.
- On: only node 7 is used: 6 raids, 60 energy and 2.568 items a day. 20 / 2.568 = 7.8, so the need is met on day 8.

#### Scenario: Ancient Alloy with the setting on

- **GIVEN** the worked example's goal and account
- **WHEN** the setting is turned on
- **THEN** the goal's estimate moves from day 4 to day 8, and Schedule raids only Saim-Hann Mirror Elite 7 for it

#### Scenario: Planners agree

- **GIVEN** the setting is on
- **WHEN** Today, Schedule, Goals and the plan wizard each estimate the same material
- **THEN** none of them uses a manual battle

#### Scenario: Only a manual battle drops the material

- **GIVEN** a goal needs a material whose only reached location is a manual battle
- **WHEN** the setting is on
- **THEN** the goal is blocked for lack of a farm location and shows no completion date

#### Scenario: Pinned locations

- **GIVEN** a goal pins one raidable battle and one manual battle
- **WHEN** the setting is on
- **THEN** only the raidable one is farmed for it

#### Scenario: Material details still list the battle

- **GIVEN** the setting is on
- **WHEN** the player opens the details of a material a manual battle drops
- **THEN** that battle is still listed as a source

### Requirement: Raidable battles win ties while the setting is off

While the setting is off, every planner SHALL still place a manual battle after a raidable one with the same energy per item (to two decimals), as Today does.

#### Scenario: Equal energy per item

- **GIVEN** the setting is off and a goal's material costs the same energy per item at a manual and at a raidable battle
- **WHEN** the goal is estimated
- **THEN** the raidable battle's attempts are used before the manual one's, on Goals, Schedule and Today alike

### Requirement: Estimates wait for the setting

While the account's settings load, planners SHALL show their existing loading state rather than dates that may change once the setting is known. When the settings can't be read, planners SHALL use the default, off, the same as daily energy falls back to its default.

#### Scenario: Settings still loading

- **GIVEN** the setting is on for the account
- **WHEN** Goals loads and the settings have not arrived yet
- **THEN** no date that uses a manual battle is shown

#### Scenario: Settings can't be read

- **WHEN** reading the account's settings fails
- **THEN** planners estimate as if the setting were off
