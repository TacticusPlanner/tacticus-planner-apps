# v1-profile-import Specification

## Purpose

Defines the V1 profile import dialog: it takes V1 credentials and a selection of profile parts, leaves goal and Legendary Event plan creation to the import operation, and reports each selected part's outcome — per-goal and per-event outcomes in four buckets with translated reasons — without silent no-ops or retained credentials.

## Requirements

### Requirement: The dialog does not create goals itself

The import operation SHALL create the imported goals. The dialog SHALL NOT
submit goal-creation requests, and SHALL NOT compute any part of a goal's
initial state. After the operation returns, the dialog SHALL refresh the goal
and project views so the newly created goals are visible.

#### Scenario: No goal-creation request is issued

- **GIVEN** the goals part is selected
- **WHEN** an import completes
- **THEN** the dialog issues no goal-creation request of its own

#### Scenario: Goal views refresh after an import

- **GIVEN** the goals part was imported and created goals
- **WHEN** the user closes the dialog and views their goals
- **THEN** the newly created goals are shown without a manual reload

### Requirement: Goal outcomes are reported in four buckets

The result SHALL group per-goal outcomes into four buckets, each with a count:

- **imported** — goals created, reporting the number of goals and the number of
  units as two distinct values;
- **needed no import** — outcomes whose reason is that the target was already
  reached, a matching goal already existed, or the goal was merged into
  another;
- **not imported** — outcomes whose reason is an unknown unit, an unsupported
  V1 goal type, an untranslatable target, or a missing target;
- **failed** — outcomes for goals that could not be created.

The needed-no-import bucket SHALL be collapsed by default and expandable. The
not-imported and failed buckets SHALL be expanded when non-empty. A bucket with
no outcomes SHALL NOT be shown.

#### Scenario: Imported reports goals and units separately

- **GIVEN** an import created five goals across four units
- **WHEN** the result is shown
- **THEN** it reports five goals and four units as distinct values, and does not present a
  single ambiguous "created" number

#### Scenario: Benign outcomes are collapsed

- **GIVEN** an import in which several goals needed no import and none failed
- **WHEN** the result is shown
- **THEN** the needed-no-import bucket shows a count and is collapsed, and can be expanded to
  list its goals

#### Scenario: Attention-needing outcomes are expanded

- **GIVEN** an import in which one goal's unit was unknown to the catalog
- **WHEN** the result is shown
- **THEN** the not-imported bucket is shown expanded

#### Scenario: Empty buckets are omitted

- **GIVEN** an import in which every goal was created
- **WHEN** the result is shown
- **THEN** only the imported bucket is shown

### Requirement: A not-imported or failed outcome names what it concerned

Each outcome listed in the not-imported or failed bucket SHALL show the unit it
concerned, the goal type when one was determined, and a reason in the user's
language. For an unknown unit the outcome SHALL show the unit identifier as it
appeared in the V1 profile, because that is the value that failed to match.

#### Scenario: Unknown unit shows the V1 identifier

- **GIVEN** an outcome reporting that a goal's unit is not in the game catalog
- **WHEN** it is listed
- **THEN** it shows the unit identifier as it appeared in the V1 profile

#### Scenario: A failed goal shows its reason

- **GIVEN** an outcome reporting that a goal could not be created
- **WHEN** it is listed
- **THEN** it shows the unit, the goal type, and the reason the creation was refused

### Requirement: Automatically added prerequisites are reported as such

An outcome for a goal the import added on the user's behalf SHALL be presented
in the imported bucket, identified as automatically added, and SHALL name the
goal it was added for.

#### Scenario: A synthesized Unlock goal is identified

- **GIVEN** an import that added an Unlock goal so an imported Rank goal could proceed
- **WHEN** the result is shown
- **THEN** the Unlock goal appears as imported, marked as automatically added, and names the
  Rank goal it was added for

### Requirement: Outcome codes and statuses have translated copy

Every outcome code and every outcome status the import can return SHALL have
user-facing copy in every supported locale. No outcome SHALL render a raw
machine-readable code or untranslated server text to the user.

#### Scenario: No raw codes are displayed

- **GIVEN** a result containing outcomes across all four buckets
- **WHEN** it is rendered in any supported locale
- **THEN** no machine-readable code string appears in the output

### Requirement: Each part's outcome shows its reason, not only its status

A part's reported outcome SHALL include the reason for that outcome when the
import supplied one. A part that succeeded but did not import everything it
covers SHALL show that qualification alongside its success.

#### Scenario: A partial success is qualified

- **GIVEN** a part that imported successfully but could not carry across some of its data
- **WHEN** the result is shown
- **THEN** that part shows both its success and the qualification describing what was not
  imported

#### Scenario: A skipped part explains why

- **GIVEN** a selected part the V1 profile had no data for
- **WHEN** the result is shown
- **THEN** that part's outcome states that the V1 profile held no such data

### Requirement: The goals part status reflects what the import did

The goals part's reported status SHALL be derived from the goal outcomes. It
SHALL NOT report success when no goal was created.

#### Scenario: No goals created is not reported as success

- **GIVEN** an import in which every goal outcome was not-imported or failed
- **WHEN** the result is shown
- **THEN** the goals part does not report success

### Requirement: A refused goals import explains the remedy

When the import refuses the goals part because the account has no synced player
data, the dialog SHALL present that as a blocking explanation naming the
remedy — sync player data, then import goals again — rather than as a failure
or a generic skip.

#### Scenario: Sync-required is explained, not reported as an error

- **GIVEN** an account with no synced player data
- **WHEN** the goals part is imported
- **THEN** the result explains that player data must be synced first and that goals can then be
  imported again

### Requirement: Automatic prerequisite creation is always enabled

The import SHALL always request automatic prerequisite creation, matching the
manual create-goal flow's own default. The automatic prerequisites are Unlock and
Ascension goals only; a Level goal is never created, since the level a Rank or
Ability goal needs is shown on that goal (see `rank-level-progression`). There SHALL NOT be a part-selection
control to disable it — offering one that quietly leaves imported goals
blocked on a prerequisite the user didn't realize they'd opted out of was
worse than not offering the choice at all.

#### Scenario: A missing prerequisite is added without being asked for

- **GIVEN** an imported goal needs an Unlock or Ascension goal that
  does not yet exist
- **WHEN** the import runs
- **THEN** the prerequisite goal is created and reported as an automatically
  added outcome, with no user selection involved

#### Scenario: No Level prerequisite is created

- **GIVEN** an imported Rank goal whose character is below the level its target needs
- **WHEN** the import runs
- **THEN** no Level goal is created for it and the Rank goal shows its required level as ordinary progress

### Requirement: The dialog describes what the import actually does

The dialog's description SHALL state the import's actual behavior. It SHALL NOT
state that matching V2 goals are replaced, and SHALL NOT state, unconditionally,
that imported goals are paused or that none are, and SHALL NOT refer to an
active project or Current plan.

#### Scenario: The description matches the behavior

- **WHEN** the dialog is opened
- **THEN** its description does not claim that matching goals are replaced, does
  not refer to an active project or Current plan, and states the status
  imported goals receive as the import actually assigns it

### Requirement: An unselected part occupies no row in the result

A part the user did not select SHALL NOT occupy a row in the result. The result
SHALL report an outcome for every part the import was asked to process, and only those parts, so a cleared part
cannot be mistaken for one that was attempted and skipped.

#### Scenario: A cleared part has no row

- **GIVEN** the user cleared the guild token part
- **WHEN** the import completes
- **THEN** no row for the guild token part appears in the result

#### Scenario: Selected parts each keep a row

- **GIVEN** the user selected the personal API key part and the goals part
- **WHEN** the import completes
- **THEN** the result has a row for each of those two parts

### Requirement: The import dialog takes V1 credentials and a part selection

The dialog SHALL accept a V1 username and password and SHALL let the user
choose which parts of the V1 profile to import, including **Legendary Event
plans** (the API's `legendaryEventPlans` part) and **Teams** (the API's `teams`
part), each with a description of what it brings. V1 credentials SHALL be used
for the import only and SHALL NOT be retained after the dialog closes.

#### Scenario: Reopening the dialog presents empty credentials

- **GIVEN** the user submitted an import and closed the dialog
- **WHEN** the dialog is reopened
- **THEN** the password field is empty

#### Scenario: No part selected prevents submission

- **WHEN** the user clears every part from the selection
- **THEN** the dialog's submit control is unavailable

#### Scenario: Legendary Event teams is a selectable part

- **WHEN** the dialog opens from the account page or from onboarding
- **THEN** a "Legendary Event plans" part is listed with the other parts, unchecked on the account page and checked in onboarding, and its description names hand-built teams, notes, per-run mission and pack inputs, and Maybe clear / Stop here marks for the events the planner knows, and says cleared battles come from the Tacticus API sync rather than from V1

#### Scenario: Teams is a selectable part

- **WHEN** the dialog opens from the account page or from onboarding
- **THEN** a "Teams" part is listed after "Legendary Event plans", unchecked on the account page and checked in onboarding, and its description names V1's Teams page, the limit of 50, the War Offense and War Defense modes, that existing teams are kept, and that V1's deployed-units list and War Defense slot picks are not imported

### Requirement: Submitting is never a silent no-op

The dialog's submit control SHALL be unavailable whenever submitting would not
start an import. Every condition that prevents an import from starting SHALL be
reflected in the control's availability. Activating the submit control SHALL
either start an import or be impossible; it SHALL NOT complete without
starting an import, without a progress indication, and without a message.

#### Scenario: Missing password makes the control unavailable

- **GIVEN** the username is filled, at least one part is selected, and the password is empty
- **WHEN** the dialog is rendered
- **THEN** the submit control is unavailable

#### Scenario: Missing username makes the control unavailable

- **GIVEN** the password is filled, at least one part is selected, and the username is empty
- **WHEN** the dialog is rendered
- **THEN** the submit control is unavailable

#### Scenario: Whitespace-only username does not count as filled

- **GIVEN** the username contains only whitespace and the password is filled
- **WHEN** the dialog is rendered
- **THEN** the submit control is unavailable

### Requirement: A completed import clears the password and says so

After an import run completes, the dialog SHALL clear the password and SHALL
indicate that the run finished and that re-running requires entering the
password again. The submit control SHALL be unavailable until the password is
entered again.

#### Scenario: Completed run explains why submission is unavailable

- **GIVEN** an import run has completed and its result is shown
- **WHEN** the user looks at the dialog
- **THEN** the submit control is unavailable and the dialog states that the password must be
  entered again to run another import

#### Scenario: Re-entering the password restores submission

- **GIVEN** an import run has completed and the password was cleared
- **WHEN** the user enters the password again
- **THEN** the submit control becomes available

#### Scenario: A second run replaces the previous result

- **GIVEN** an import run has completed and its result is shown
- **WHEN** the user re-enters the password and submits again
- **THEN** the dialog indicates progress and then shows the new run's result in place of the
  previous one

### Requirement: A failed import leaves the dialog usable

When an import fails, the dialog SHALL show the failure and SHALL remain
usable: no progress indication persists, the entered username is preserved, and
the dialog does not close on its own.

#### Scenario: Failure keeps the username and stops the progress indication

- **GIVEN** the user submits credentials and the import fails
- **WHEN** the failure is shown
- **THEN** no progress indication remains, the username is still filled, and the dialog is still
  open

#### Scenario: Correcting the password allows a retry

- **GIVEN** an import failed because the credentials were rejected
- **WHEN** the user enters a different password
- **THEN** the submit control is available and submitting starts a new import

### Requirement: Legendary Event import outcomes are reported per event

When the Legendary Event teams part was selected, the result SHALL list one
outcome per V1 event in the same four buckets as goals: **imported** (event name
with the number of teams and, when any, the number of runs of inputs and the
number of marks; an event with code `inputs_imported` shows only the runs of
inputs and marks), **needed no import**
(the plan already had the teams, inputs, marks and notes), **not imported** (the event
is not in the planner's catalog), **failed**. An event imported without a single
kept team, run inputs or marks SHALL say so instead of reporting teams
imported, and SHALL show no team count. Each event's issues (a dropped unit, a
dropped objective, a skipped or merged team, existing planner notes kept over
the V1 notes, V1 notes shortened, a run input reduced to the event's bound, an
unrecognised run, existing planner run inputs kept, a mark on an unknown lane,
battle or objective skipped, existing planner marks kept) SHALL be listed under that
event with a translated reason and the value concerned, and never as raw codes.
The event name SHALL be the event unit's localized name when the catalog knows
it, otherwise the V1 event number. The part's own row SHALL carry a translated
reason, including when nothing was imported because every event already had
everything, is not in the catalog or had nothing to import. After an import with
the part selected, the Legendary Event plan views SHALL refresh.

#### Scenario: Imported event lists its issues

- **GIVEN** Lysander imported two teams and one unit was unknown
- **WHEN** the result is shown
- **THEN** the imported bucket lists Lysander with "2 teams" and, beneath it, one line saying a unit was not recognised, naming the team and the V1 value

#### Scenario: Inputs imported for a plan that had teams

- **GIVEN** Lysander's teams were imported earlier and this import wrote run inputs for runs 1 and 2
- **WHEN** the result is shown
- **THEN** the imported bucket lists Lysander with "inputs for 2 runs" and no team count

#### Scenario: Clamped run input explained

- **GIVEN** Uthar's run 2 regular missions were reduced from 12 to 10
- **WHEN** the result is shown
- **THEN** a line under Uthar says run 2 regular missions were reduced from 12 to the event's 10

#### Scenario: Marks imported and one skipped

- **GIVEN** Lysander's import wrote 3 marks and skipped one on the unrecognised objective "Psyker" in Alpha
- **WHEN** the result is shown
- **THEN** Lysander's line includes "3 marks" and a line beneath it says a mark on the unrecognised objective "Psyker" in Alpha was skipped

#### Scenario: Finished event is not imported

- **GIVEN** the V1 profile had teams for an event the catalog does not carry
- **WHEN** the result is shown
- **THEN** the not-imported bucket lists that event by its V1 number with the reason that the planner does not have that event yet

#### Scenario: Teams appear after import

- **GIVEN** the user had Lysander's page open in another tab
- **WHEN** the import completes with the part selected
- **THEN** the Teams section, the run inputs drawer and the progress grid marks on that page show the imported values after its plan query refreshes

#### Scenario: Event imported without any team

- **GIVEN** every V1 team of Lysander was dropped as unknown units and the V1 profile has no run inputs or marks for it
- **WHEN** the result is shown
- **THEN** the imported bucket lists Lysander with no team count, a reason saying none of its teams could be kept, and issue lines for the dropped units and teams

#### Scenario: Existing notes are kept

- **GIVEN** the planner already had notes for Lysander and the V1 profile has notes for it too
- **WHEN** the result is shown
- **THEN** a line under Lysander says the planner's notes were kept and the V1 notes were not imported

#### Scenario: Nothing imported because every event was skipped

- **GIVEN** each V1 event already has its teams, inputs, marks and notes in the planner or is not in the catalog
- **WHEN** the result is shown
- **THEN** the Legendary Event teams part row explains, in translated copy, that nothing was imported and why

### Requirement: Cap and truncation outcomes have translated copy

The import report SHALL bucket and translate the goal outcome codes `goal_limit_reached` (not imported), `project_limit_reached` (failed), `too_many_goals` (not imported) and `outcomes_truncated` (not imported). Legendary Event issue lines SHALL translate `lane_team_limit_reached`, naming the lane and the 50-team cap, and `issues_truncated`, naming how many issues were not listed.

#### Scenario: The account was at the project cap

- **WHEN** the goals' outcomes are `project_limit_reached`
- **THEN** they are listed as failed with the translated "archive one and import again" reason

### Requirement: The user-id part's refusals have translated copy

The Tacticus user id part SHALL translate `invalid_tacticus_user_id` and `tacticus_user_id_conflict` instead of showing the server message.

#### Scenario: The V1 user id is already claimed

- **WHEN** the user-id part fails with `tacticus_user_id_conflict`
- **THEN** its row shows the translated "already linked to another planner account" reason

### Requirement: The import offers a roster snapshots part

The V1 import dialog SHALL offer a "Roster snapshots" part, off by default. Its description SHALL say that V1 snapshots are copied newest first up to the 20-snapshot limit, and that snapshots in V1's trash are not copied. After the import, the part SHALL show its status and reason like the other parts. It SHALL group per-snapshot outcomes into Imported, Already imported, Over the limit, In V1 trash and Failed, each with a count and expandable to snapshot names and dates. A snapshot with dropped units SHALL show "<n> units not recognised". Every outcome code SHALL have translated copy.

#### Scenario: Partial import over the limit

- **GIVEN** a user with 18 V2 snapshots and 5 live V1 snapshots
- **WHEN** they import with Roster snapshots selected
- **THEN** the part shows Imported 2 and Over the limit 3, and expanding Over the limit lists the three oldest V1 snapshots

#### Scenario: Not selected

- **WHEN** the user imports without selecting Roster snapshots
- **THEN** the part shows as not selected and no snapshots are created

### Requirement: Team import outcomes are reported per team

When the Teams part was selected, the result SHALL list one outcome per V1 team in the same four buckets as goals: **imported** (the team name), **needed no import** (code `already_imported`, the V1 team was imported before, even if it has since been renamed; and code `duplicate_name`, a team made in the planner already has that name), **not imported** (codes `team_limit_reached` and `no_units`), and **failed** (code `invalid_team`). Each team's issues SHALL be listed under it with a translated reason and the value concerned, never as raw codes: a unit or campaign that was not recognised, a repeated unit kept once, a flex section dropped because V1 had no core characters before it, a shortened name or notes, and each team rule the imported team breaks, with a note that it can be fixed on the Teams page. The part's own row SHALL carry a translated reason for `missing_teams`, `invalid_teams`, `teams_skipped` and `team_import_failed`. After an import with the part selected, the Teams views SHALL refresh.

#### Scenario: Imported team lists its issues

- **GIVEN** "Horde core" was imported with two characters, one unit was unknown, and the team breaks `tooFewCharacters`
- **WHEN** the result is shown
- **THEN** the imported bucket lists "Horde core" with one line naming the unrecognised V1 value, one line saying a team needs at least 3 characters, and a link to the Teams page

#### Scenario: Re-run

- **GIVEN** every V1 team was imported before, and one has since been renamed
- **WHEN** the result is shown
- **THEN** every team, including the renamed one, is in the needed-no-import bucket with the already-imported reason, and the part's row explains that no new team was imported

#### Scenario: Name taken by a planner team

- **GIVEN** the player made a team "Horde" in the planner, and V1 has a team "horde" never imported
- **WHEN** the result is shown
- **THEN** "horde" is in the needed-no-import bucket with a reason saying a team with that name already exists

#### Scenario: Teams limit

- **GIVEN** 2 teams were skipped with `team_limit_reached`
- **WHEN** the result is shown
- **THEN** both are in the not-imported bucket with a reason naming the limit of 20

#### Scenario: Teams page refreshes

- **GIVEN** the Teams page data is cached
- **WHEN** an import with Teams selected completes
- **THEN** the Teams page shows the imported teams without a reload

### Requirement: The import offers a raid settings part

The dialog SHALL list a "Raid settings" part (the API's `planningSettings` part) after Goals, unchecked on the import page and checked in onboarding. It covers V1's daily energy, raid order, Fewer raids, custom location matrix and XP income. Its description SHALL say that it replaces those values in Planning Settings and can change goal dates. After an import that included it, raids and goal estimates SHALL use the imported values without a manual reload. Each reason code the part can return SHALL have translated copy.

#### Scenario: Imported energy is used right away

- **GIVEN** a V1 profile on 638 energy and an account on 288
- **WHEN** the user imports the raid settings part and opens Plan > Goals
- **THEN** Planning Settings shows 638 and the goal estimates use it

#### Scenario: V1's amount isn't offered

- **WHEN** the part reports `Imported` with code `daily_energy_adjusted`
- **THEN** its row says the closest amount was set

#### Scenario: V1 used All locations

- **WHEN** the part reports `Imported` with code `all_locations_not_supported`
- **THEN** its row says that V2 has no All locations strategy and plans the cheapest locations instead

#### Scenario: V1 used Custom

- **WHEN** the part reports `Imported` with code `custom_uses_least_energy`
- **THEN** its row says that plans here use the cheapest of the allowed locations
