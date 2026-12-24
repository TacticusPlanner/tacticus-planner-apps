# plan-raid-settings Specification

## Purpose

Defines the account settings every raid plan and farming date follows: the raid order, fewer raids, raidable battles only, and which campaign types each rarity may be farmed at.

## Requirements

### Requirement: Raid settings belong to the account

The planner SHALL keep these raid settings on the player's account, with the same value on every device and page:

| Setting        | Values                                                        | Default       |
| -------------- | ------------------------------------------------------------- | ------------- |
| Raid order     | By priority, Combined                                         | By priority   |
| Fewer raids    | on, off                                                       | off           |
| Raidable only  | on, off                                                       | off           |
| Raid locations | the campaign types left out per upgrade rarity and for shards | none left out |

Every raid plan and farming date SHALL follow them: Today and Bonus raids, Plan > Schedule, the Home raids widget, the HSE and HRE raid lists, quest event prep, goal estimates and previews, Plan > Insights and the Legendary Event plan wizard. The "Plan options" chips MAY replace raid order, Fewer raids and Raidable only for one visit on the pages `daily-raids-today` names.

- **By priority** spends each day's energy goal by goal in priority order. **Combined** spends it on one list of what every goal in the plan needs, longest to finish first (`daily-raids-today` "Today quick filters" defines both and Fewer raids). An estimate of one goal on its own has nothing to combine and SHALL be the same in either order.
- The HSE and HRE tabs' own order (points or energy) SHALL apply to event farming whatever the raid order is.

#### Scenario: Default

- **GIVEN** an account that never changed a setting
- **THEN** every plan and date is the same as before these settings existed

#### Scenario: Same on another device

- **WHEN** the player chooses Combined on a phone and then loads Plan > Goals on a desktop
- **THEN** the desktop's goal dates are those of the combined list

#### Scenario: Goals agree with Schedule

- **GIVEN** the raid order is Combined and no chip is on
- **THEN** a goal's date on Plan > Goals is the day Plan > Schedule farms its last material

### Requirement: Raid locations limit where a material is farmed

A material SHALL NOT be planned, priced or dated at a battle whose campaign type is left out for that material's rarity, or for shards when the need is a character's shards. The next best allowed location SHALL be used instead. The types are the ones the Raids Filters use: Elite covers Elite and Mirror Elite, Standard and Extremis are a campaign event's two tracks, Early is Indomitus' opening battles at 5 energy, and Normal every other standing battle.

- A location the player pinned on a goal SHALL still be farmed for that goal.
- A material with no allowed location left SHALL block its goal, naming the planning settings.
- Displays that list places rather than plan raids, such as material details, SHALL still show the battle.

#### Scenario: Elite left out for Common

- **GIVEN** a Common material's cheapest location is an Elite battle, and it also drops at a Mirror battle
- **WHEN** Elite is left out for Common
- **THEN** every plan farms it at the Mirror battle, and Rare materials are still farmed at Elite battles

#### Scenario: A pinned location

- **GIVEN** a goal pins an Elite battle for a Common material, and Elite is left out for Common
- **THEN** that goal still farms it there

#### Scenario: A new goal's default shard location

- **GIVEN** Elite is left out for shards and a hero's cheapest shard node is Elite
- **WHEN** the player opens Create goal for that hero
- **THEN** the cheapest allowed node is selected, or none when no node is allowed

#### Scenario: What would unblock the goal

- **GIVEN** a goal is blocked because its material's reached nodes are all left out
- **THEN** the goal lists the allowed nodes it could unlock, the same as a goal with no reached node

### Requirement: Raidable only leaves manual battles out of every plan

A **manual battle** is one `daily-raids-today` marks as such: a track's next unbeaten battle, or a battle the player recorded with fewer than 3 medals. While Raidable only is on, a manual battle SHALL NOT be planned, priced or used for a date by any of: Today and Bonus raids, Plan > Schedule, the Home raids widget, the HSE and HRE raid lists, quest event prep, goal estimates and previews, Plan > Insights' estimates, and the Legendary Event plan wizard. Another location of the same material SHALL be used instead, including when a goal pins its farm locations: a pinned manual battle SHALL be left out and only the goal's other pinned locations used. A material with no other location SHALL have no farm location, the same as when every node is locked.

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

### Requirement: Raidable battles win ties while Raidable only is off

While Raidable only is off, every planner SHALL still place a manual battle after a raidable one with the same energy per item (to two decimals), as Today does.

#### Scenario: Equal energy per item

- **GIVEN** the setting is off and a goal's material costs the same energy per item at a manual and at a raidable battle
- **WHEN** the goal is estimated
- **THEN** the raidable battle's attempts are used before the manual one's, on Goals, Schedule and Today alike

### Requirement: Estimates wait for the settings

While the account's settings load, planners SHALL show their existing loading state rather than dates that may change once the settings are known. When the settings can't be read, planners SHALL use the defaults, the same as daily energy falls back to its default.

#### Scenario: Settings still loading

- **GIVEN** Raidable only is on for the account
- **WHEN** Goals loads and the settings have not arrived yet
- **THEN** no date that uses a manual battle is shown

#### Scenario: Settings can't be read

- **WHEN** reading the account's settings fails
- **THEN** planners estimate as if every setting were at its default
