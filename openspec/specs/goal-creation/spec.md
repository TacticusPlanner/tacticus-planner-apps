# goal-creation Specification

## Purpose

Ensures users can repeatedly create combined goals from the creation sheet
without stale submission feedback blocking a subsequent attempt.

## Requirements

### Requirement: Goal creation is ready for a subsequent use after success

The system SHALL return the goal-creation sheet to a non-submitting state when
a successful normal goal creation closes the sheet. A subsequent opening of the
same sheet instance MUST present the submit action according to the form's
current validation state, rather than treating the earlier request as active.

#### Scenario: Reopen after a successful normal creation

- **WHEN** a user submits a valid goal with "Create another" disabled, the
  creation succeeds, and the user opens the goal-creation sheet again
- **THEN** the sheet shows no submission progress indicator and its submit
  action is not disabled because of the preceding submission

### Requirement: Create-another success remains immediately usable

After a successful creation with "Create another" enabled, the sheet SHALL remain open in an idle submission state for a new goal, carrying over only the context "Consecutive creation retains compatible context" allows.

#### Scenario: Create another after success

- **WHEN** a user submits a valid goal with "Create another" enabled and the creation succeeds
- **THEN** the sheet stays open, the project and compatible goal-type context remain available, unit-specific targets and start-paused reset, and the submit action is no longer shown as submitting

### Requirement: The Ability card has an independent target selector per ability track

The create-goal sheet's Ability card SHALL present two separate target-level selectors —
one for the active/primary track and one for the passive/secondary track — instead of a
single target applied to both. Each selector SHALL be editable without changing the other.
A single Ability goal MAY raise one track or both tracks. The goal SHALL remain submittable
only when at least one track's target is above that track's current level; when neither
target exceeds its current level the sheet SHALL surface the existing "nothing to do"
validation message and block submission.

#### Scenario: Only one track targeted

- **WHEN** a user sets the active target above the current active level and leaves the
  passive target at the current passive level
- **THEN** the goal is valid and, on submission, the passive range starts and ends at the
  current passive level while the active range runs from the current active level to the
  chosen target

#### Scenario: Both tracks targeted at different levels

- **WHEN** a user sets the active target to one level and the passive target to a different
  level, both above their current levels
- **THEN** the goal is valid and each track's submitted range independently runs from its
  current level to its own chosen target

#### Scenario: Targets seed from current levels

- **WHEN** a user selects a unit and enables the Ability goal type
- **THEN** each track's target selector defaults to that track's current level plus one (or
  to the maximum ability level when the track is already at the maximum)

### Requirement: The Ability target selectors offer the full level range

Each Ability target selector SHALL offer every integer level from the track's current level
through the maximum ability level, rather than only one milestone value per rarity tier. The
track's current level SHALL itself be selectable and SHALL mean "leave this track where it
is"; levels below the current level SHALL NOT be selectable for that track. Rarity tiers MAY
be shown as visual section headers within the list. A target above the unit's current rarity
ability cap SHALL be selectable and SHALL NOT be hidden or disabled.

#### Scenario: Intermediate level is selectable

- **WHEN** a unit's active ability is at level 12 and the rarity cap is 17
- **THEN** the active target selector offers 12, 13, 14, 15, 16, and 17 as selectable options

#### Scenario: Above-cap level is selectable

- **WHEN** a unit's current rarity ability cap is 17 and the maximum ability level is 60
- **THEN** the target selector still offers levels above 17 up to 60 as selectable options

#### Scenario: Levels below the current level are not selectable

- **WHEN** a unit's passive ability is at level 20
- **THEN** the passive target selector offers 20 (meaning "leave the passive track alone") but
  no level below 20

### Requirement: Ability track labels match the entity type

The Ability card and the unit info card SHALL label the two ability tracks according to the
selected entity: "Active" and "Passive" for a Character, "Primary" and "Secondary" for a
Machine of War. This applies to both the read-only current-level fields and the target
selectors.

#### Scenario: Character labels

- **WHEN** the selected entity is a Character
- **THEN** the current-level and target fields are labelled with "Active" and "Passive"

#### Scenario: Machine-of-War labels

- **WHEN** the selected entity is a Machine of War
- **THEN** the current-level and target fields are labelled with "Primary" and "Secondary"
  and never "Active" or "Passive"

### Requirement: The Upgrade card offers farmable materials for the selected range

The create-goal sheet's Upgrade card SHALL offer, as selectable targets, the farmable base
materials required by the currently selected rank range — obtained by expanding every
crafted upgrade in that range through its recipe, recursively, until only non-craftable
materials remain. The offered set SHALL be deduplicated, and each entry SHALL carry the
total quantity that range requires, which SHALL prefill the target's quantity when it is
selected. A Machine of War SHALL be offered the same expansion over its ability recipes.
When the Upgrade goal counts toward a Rank goal that ends past the range's end (partway through
the next rank, e.g. Diamond I (3/6) against a range ending at Diamond I), the range SHALL reach to
that goal's end, its applied slots included, so the quantities cover every slot of the goals it
counts toward; the card SHALL say which end the quantities reach to. Editing an Upgrade goal SHALL
offer its materials the same way.

Whenever the Upgrade goal type can be enabled for the selected unit, the offered set SHALL
NOT be empty.

#### Scenario: A rank range whose upgrades are all crafted

- **GIVEN** a Character whose selected rank range requires only crafted upgrades
- **WHEN** the user enables the Upgrade goal type
- **THEN** the card offers the base materials those crafted upgrades decompose into, and
  the user can select one

#### Scenario: Quantity reflects the decomposed requirement

- **WHEN** the user selects an offered material
- **THEN** its target quantity prefills with the total number of that material the selected
  rank range requires, counting every crafted upgrade it is an ingredient of

#### Scenario: Quantity reaches a linked Rank goal ending partway through a rank

- **GIVEN** a Rank goal Gold III → Diamond I (3/6) for the selected Character
- **WHEN** the Upgrade card's range is Gold III → Diamond I and it counts toward that Rank goal
- **THEN** each material's quantity includes what the first three slots of Diamond I need, and
  the "Counts toward" field says the quantities reach to Diamond I (3/6)

#### Scenario: Changing the rank range changes the suggestions

- **WHEN** the user changes the Upgrade card's rank range
- **THEN** the offered materials and their required quantities are recalculated for the new
  range

### Requirement: A blocked submission states its reason

The create-goal sheet SHALL show every reason the submit action is disabled at the same time, each inline under the control that causes it and inside that goal type's card. The reasons include incomplete configuration, a target already reached, and a slot conflict. A summary next to the submit action SHALL count the open problems. Activating a summary item SHALL scroll to its control and focus it. Each control with a problem SHALL be marked invalid, and SHALL reference its message, for assistive technology. An enabled Upgrade goal with no selected target SHALL be reported as requiring at least one target.

#### Scenario: Upgrade enabled with no target selected

- **WHEN** a user enables the Upgrade goal type and has selected no upgrade target
- **THEN** the Upgrade card shows a message stating that at least one upgrade target is required, the summary counts one problem, and the submit action is disabled

#### Scenario: Message clears once a target is selected

- **WHEN** the user then selects an upgrade target
- **THEN** the message is no longer shown and the summary no longer counts it

#### Scenario: Several problems at once

- **GIVEN** Incisus has an in-flight Rank goal ending at Gold III
- **WHEN** the user enables Rank with target Gold III and Upgrade with no material
- **THEN** the Rank card shows the slot conflict and the Upgrade card shows the missing-target message, both at the same time, and the summary states that 2 problems remain

#### Scenario: Summary moves focus

- **WHEN** the user activates the slot-conflict item in the summary
- **THEN** the form scrolls to the Rank card's target control and that control receives focus

#### Scenario: Assistive technology

- **WHEN** a control has a problem
- **THEN** it is exposed as invalid and its accessible description includes the message

### Requirement: Goal creation offers an explicit start-paused option

The creation sheet SHALL offer a control that creates the goal in the Paused status instead of the Active one. The control SHALL default to off, SHALL be visible in the form (labelled "Create paused") rather than reached through a menu or a hover-only affordance, and SHALL explain what choosing it means — that the goal is created but left out of daily planning until it is resumed — as an accessible tooltip on its label, not a helper paragraph. Its value SHALL be sent with the submission so that the created goal's status reflects the user's choice, and SHALL apply to every goal a single submission creates, including the prerequisite goals of a combined creation. The control SHALL reset to off whenever the form resets for a subsequent creation.

#### Scenario: Default creation is active

- **WHEN** the user creates a goal without touching the start-paused control
- **THEN** the created goal is Active

#### Scenario: Choosing start paused

- **WHEN** the user turns the start-paused control on and creates a goal
- **THEN** the created goal is Paused and is listed under the status filter that shows paused goals

#### Scenario: A combined creation is paused as a whole

- **GIVEN** the form has auto-suggested prerequisite goals alongside the requested one
- **WHEN** the user turns the start-paused control on and submits
- **THEN** every goal created by that submission, prerequisites included, is Paused

#### Scenario: The control is discoverable

- **WHEN** the creation sheet renders at either breakpoint
- **THEN** the start-paused control is visible in the form without opening another control, and its label carries the explanation as an accessible tooltip

#### Scenario: The choice does not carry into the next creation

- **GIVEN** the user created a goal with start-paused on and chose to create another
- **WHEN** the form is presented again
- **THEN** the start-paused control is off

### Requirement: An above-cap ability target auto-suggests an Ascension prerequisite and shows its required level

When a chosen ability target exceeds what the unit's current progression permits, the
create-goal sheet SHALL auto-suggest the same Ascension prerequisite it suggests for a
too-high Rank target: an Ascension prerequisite that raises the unit into the lowest rarity
tier whose ability cap covers the higher of the two chosen targets, unless an Ascension goal
covering that tier is already included. It SHALL NOT suggest a Level prerequisite. Instead, for a
Character, when the level implied by the higher of the two chosen ability targets exceeds the
character's current level, the Ability card SHALL show that required level as ordinary progress
on the Ability goal (see `rank-level-progression`'s "A Rank or Ability goal shows the level it
needs").

Accepting the Ascension suggestion SHALL prepend the Ascension goal to the combined set with the
correct dependency ordering. The Ability goal SHALL additionally **declare a dependency
on** the Ascension goal whose suggestion its target drove, not merely be ordered after it;
the declared dependency is what establishes that the ability target becomes reachable, and
without it the target is refused as exceeding the unit's cap. This applies to Character
goals and to Machine-of-War Ability goals alike; a Machine of War has no character level, so
its Ability goal shows no required-level note, and both declare the same dependency.

#### Scenario: Target above the current rarity cap

- **GIVEN** an Epic unit whose ability cap is 35 and whose current character level is 30
- **WHEN** the user sets an ability target of 42
- **THEN** the sheet offers an Ascension suggestion into the Legendary tier and no Level suggestion

#### Scenario: The Ability card shows the required level

- **GIVEN** a Character whose current level is 30 and whose chosen ability target implies level 42
- **WHEN** the user sets that ability target
- **THEN** the Ability card shows the required level 42 and the current level as a `create-goal-level-requirement` note on the Ability goal, and no Level prerequisite is suggested or added

#### Scenario: The ability goal depends on the suggested Ascension

- **GIVEN** an ability target above the unit's current ability cap
- **WHEN** the suggested Ascension prerequisite is accepted and the combined set is submitted
- **THEN** the Ability goal declares a dependency on that Ascension goal
- **AND** the submission is accepted rather than refused for exceeding the unit's cap

#### Scenario: Machine-of-War ability goal declares the same dependency

- **GIVEN** a Machine-of-War Ability goal whose target exceeds its current rarity ability cap
- **WHEN** the suggested Ascension prerequisite is accepted and the combined set is submitted
- **THEN** the Ability goal declares a dependency on that Ascension goal

#### Scenario: Ascension already included

- **WHEN** the user has already enabled an Ascension goal that reaches the tier whose cap
  covers the ability target
- **THEN** no additional Ascension suggestion is shown for the ability target

#### Scenario: Target within the current cap

- **GIVEN** a Legendary unit whose ability cap is 50 and whose current character level is 50
- **WHEN** the user sets an ability target of 45
- **THEN** no Ascension prerequisite is suggested on account of the ability target and no required-level note is shown

#### Scenario: Machine of War above-cap target

- **WHEN** a Machine-of-War Ability goal's target exceeds its current rarity ability cap
- **THEN** an Ascension prerequisite is suggested and no Level prerequisite is suggested

### Requirement: Consecutive creation retains compatible context

During the current app session in one browser tab, the creation sheet SHALL offer the last successfully chosen project memberships and goal-type choices on a subsequent creation. These choices SHALL remain editable. The sheet SHALL NOT carry a previous unit's target levels, rank ranges, material quantities, or start-paused choice into a new goal. An explicit launch prefill, especially a viewed project's membership, SHALL take precedence over remembered values. A remembered goal type that is unavailable for the newly selected unit SHALL be left unselected.

#### Scenario: Reopen for a related goal

- **WHEN** the user completes a goal and reopens creation in the same app session without an explicit prefill
- **THEN** the last chosen project memberships are offered and compatible goal types can be reselected without carrying the old unit's target values

#### Scenario: Project-scoped launch wins

- **WHEN** the user launches creation from the Goals page scoped to a project after previously choosing different projects
- **THEN** the viewed project is preselected instead of remembered memberships

#### Scenario: Incompatible type is dropped

- **WHEN** a remembered Rank goal type is applied after the user chooses a Machine of War
- **THEN** Rank is not selected and no invalid target configuration is carried forward

#### Scenario: Remembered project no longer available

- **WHEN** a remembered project has since been archived or removed and creation is reopened without an explicit prefill
- **THEN** that project is not offered or submitted, and the user's Default project is preselected instead

#### Scenario: Session boundary

- **WHEN** the application is reloaded or a different browser tab starts a new session
- **THEN** remembered choices are cleared and ordinary default/prefill behavior applies

### Requirement: Goal creation opens as a dialog on desktop

At or above 768px, launching goal creation (from any entry point in `goal-creation-entry-points`) SHALL open the creation form in a centered dialog laid out per the space requirement of `goal-edit-dialog`; below 768px it SHALL open the existing bottom-anchored sheet. The form's fields, validation, "create another" option, prefill behavior and outside-click protection SHALL be unchanged in both presentations, and no in-progress input SHALL be lost by the presentation change.

#### Scenario: Desktop presentation

- **WHEN** the user activates Create Goal at or above 768px
- **THEN** a centered dialog opens with the same unit and goal-kind form as before

#### Scenario: Prefill and create another

- **WHEN** creation is launched with a prefilled unit and the user submits with "create another" checked
- **THEN** the dialog stays open and resets exactly as the sheet did

### Requirement: Goal creation preselects a character and keeps a compact layout

When goal creation opens without a launch that carries a unit, the dialog SHALL preselect the first Character in the unit picker's list order (Mows skipped), once the catalog is available if it is still loading. A launch that carries a unit (prefill) SHALL keep that unit, and a unit the user has chosen SHALL never be replaced. After a "create another" submission clears the form, the same rule SHALL apply again (the first Character is preselected, the remembered projects and goal types are offered as before). With a unit preselected, the current-status section and the goal-type selector SHALL appear immediately. On desktop the "Create paused" checkbox SHALL sit in the footer beside "Create another goal" on the left, and the footer's buttons SHALL be Close (outline) then the primary "Create goal" as the rightmost button. Below 768px creation SHALL follow the mobile step flow requirement. The form SHALL follow the compact-layout requirement of `goal-edit-dialog`.

#### Scenario: First character preselected

- **WHEN** creation opens with no prefill and the catalog lists characters
- **THEN** the first Character in the picker is selected and its status and goal types are shown

#### Scenario: Prefill wins

- **WHEN** creation opens with a prefilled unit
- **THEN** that unit is selected, not the first Character

#### Scenario: Create another

- **WHEN** the user submits with "create another" checked
- **THEN** the form resets and the first Character is preselected again

#### Scenario: Footer layout

- **WHEN** the desktop dialog is open
- **THEN** "Create paused" and "Create another goal" are at the footer's left, followed by Close, then Create goal at the far right

#### Scenario: Mobile footer layout

- **GIVEN** a viewport below 768px
- **WHEN** the creation sheet is on its Review step
- **THEN** the footer is one row with Back then Create goal, and "Create paused" and "Create another goal" appear in the body above the review

#### Scenario: Mobile status summary

- **GIVEN** a viewport below 768px and Incisus selected at Gold II, Legendary three red stars, level 38
- **WHEN** the sheet is on its Goals step
- **THEN** the current status shows as one line with those three values above the goal-type selector, and activating the summary expands the full status

### Requirement: Unlock is offered when a Character has any shard source

The Unlock goal type SHALL be selectable for a Character that is not already owned when the
unit has at least one campaign shard-farm node OR at least one regular (non-mythic) shop shard
offer. A shop-only unit (no campaign nodes) SHALL NOT have Unlock disabled. The "no catalog
shard locations" explanation SHALL be shown only when the unit has neither a campaign node nor
a regular shop shard offer. A Machine of War not already owned SHALL keep its existing
behaviour: Unlock is offered.

#### Scenario: Shop-only character

- **GIVEN** an unowned Character with no campaign shard-farm nodes and a regular shard offer in a daily shop
- **WHEN** the goal creation form is opened for that Character
- **THEN** the Unlock goal type is selectable and no "no catalog shard locations" message is shown

#### Scenario: Shop-only offers appear as Unlock sources

- **GIVEN** the same shop-only Character with Unlock selected
- **WHEN** the acquisition-source control renders
- **THEN** the Shops group lists the unit's regular shard offers and the Campaigns group is not rendered

#### Scenario: No source at all

- **GIVEN** an unowned Character with no campaign shard-farm nodes and no regular shop shard offers
- **WHEN** the goal creation form is opened for that Character
- **THEN** Unlock is disabled and the "no catalog shard locations" message is shown

#### Scenario: Mythic-only shop offers do not enable Unlock

- **GIVEN** an unowned Character with no campaign nodes whose only shop offers are mythic shards
- **WHEN** the goal creation form is opened
- **THEN** Unlock is disabled, since unlocking always consumes regular shards

### Requirement: An Upgrade goal persists the range it was created against

When a user creates an Upgrade goal for a Character, the create sheet SHALL send the rank range
selected on the Upgrade card with the goal. For a Machine of War, the Upgrade card SHALL offer an
independent start/end level selector per ability track, each optionally left unset; the set tracks
SHALL be sent with the goal, and the offered materials and their prefilled quantities SHALL cover
only the set tracks (the whole ladder when neither is set). The selectors SHALL use the same
layout on desktop (dialog) and mobile (sheet).

#### Scenario: Character range is sent

- **WHEN** a user creates an Upgrade goal for Incisus with the rank range Stone2→Stone4
- **THEN** the created goal stores that rank range

#### Scenario: Machine of War with one track

- **WHEN** a user sets only the primary track to levels 1→5 on a Machine of War
- **THEN** the offered materials come from the primary track's rows 1→5, and the created goal
  stores the primary range and no secondary range

#### Scenario: Machine of War with no track set

- **WHEN** a user sets neither track
- **THEN** the card offers the whole ladder and the goal is created without a range

### Requirement: The slot pre-check compares each goal's target

Before submission, the create sheet SHALL check each spec it would create against the account's in-flight goals of the same unit and type using that type's target key (the API's per-target uniqueness rule). A conflict SHALL block submission and name the existing goal with its target. Unlock SHALL still conflict with any in-flight Unlock goal of the unit.

#### Scenario: A second Ascension with a new target is allowed

- **GIVEN** Ragnar has an in-flight Ascension goal ending at `Legendary:RedFiveStars`
- **WHEN** the user creates a Ragnar Ascension goal ending at `Mythic:OneBlueStar`
- **THEN** no conflict is shown and submission is allowed

#### Scenario: An equal target is blocked

- **GIVEN** Ragnar has an in-flight Ascension goal ending at `Legendary:RedFiveStars`
- **WHEN** the user sets up another ending at `Legendary:RedFiveStars`
- **THEN** submission is blocked with a message naming the existing goal and its target

### Requirement: The Ascension prerequisite suggestion reuses a covering existing goal

When a Rank or Ability target needs a higher progression than the unit has, the sheet SHALL first look for an in-flight Ascension goal of the unit that ends at or above the required progression. If one exists, the sheet SHALL NOT suggest a new Ascension goal. The review SHALL show that the new goal will depend on the existing one, and the submission SHALL declare it in `dependsOnGoalIds`.

#### Scenario: Ragnar's next Rank milestone with Ascension already planned

- **GIVEN** Ragnar is Epic with an in-flight Rank Diamond1 goal and an in-flight Ascension goal ending at a Legendary progression that permits Adamantine1
- **WHEN** the user creates a Ragnar Rank Adamantine1 goal
- **THEN** no Ascension suggestion is shown, the review states the goal depends on the existing Ascension goal, and submission succeeds

### Requirement: A too-low existing Ascension goal does not block a new suggestion

Only when no in-flight Ascension goal covers the need SHALL the sheet suggest a new Ascension goal from the current progression to the minimum required end. A lower existing Ascension goal SHALL NOT block that suggestion.

#### Scenario: Existing Ascension goal is too low

- **GIVEN** Ragnar is Rare with an in-flight Ascension goal ending at an Epic progression
- **WHEN** the user creates a Rank target that needs Legendary
- **THEN** a new Ascension goal to the minimum Legendary progression is suggested, the submission is not blocked by the Epic goal, and the Rank goal depends on the new Ascension goal

### Requirement: Rank, Ascension and Ability cards can add milestones

The Rank, Ascension and Ability cards SHALL offer "Add milestone", which appends another end target of the same type for the same unit. Each milestone's target SHALL be above the previous milestone's target, using the card's own validation. On submission, the sheet SHALL send one combined request with one spec per milestone in the listed order, each declaring a dependency on the previous milestone. A milestone SHALL be removable before submission.

#### Scenario: Ragnar's ladder in one submission

- **GIVEN** Ragnar is Legendary at Silver2
- **WHEN** the user adds Rank milestones Gold1, Diamond1, Diamond3 and Adamantine1 and submits
- **THEN** four Rank goals are created in that order with consecutive priorities, each depending on the previous

#### Scenario: Non-increasing milestone is invalid

- **WHEN** the user adds a milestone whose target is not above the previous one
- **THEN** submission is blocked with a message on that milestone

#### Scenario: A milestone conflicts with an existing goal

- **GIVEN** Ragnar already has an in-flight Rank Diamond1 goal
- **WHEN** the ladder includes Diamond1
- **THEN** submission is blocked, naming the existing Diamond1 goal, and the user can remove that milestone

### Requirement: A ladder places its Ascension prerequisite before the milestones that need it

Any Ascension prerequisite of a ladder SHALL precede the first milestone that needs it, and every milestone that needs it SHALL depend on it. A Rank or Ability milestone the unit's current progression already permits SHALL NOT depend on any Ascension goal, including one created in the same submission. The desktop dialog and mobile sheet SHALL show the same milestone list, stacked vertically.

#### Scenario: Ladder crossing a rarity cap

- **GIVEN** Ragnar is Epic and the ladder is Diamond1 then Adamantine1, where only Adamantine1 needs Legendary
- **WHEN** the user submits with the suggested Ascension goal
- **THEN** the order is Diamond1, Ascension, Adamantine1, and only Adamantine1 depends on the Ascension goal

#### Scenario: A target the current rarity permits waits on no Ascension

- **GIVEN** Wrask is Legendary 3★, whose ability cap is 50
- **WHEN** the user submits an Ascension goal to Legendary 5★ together with an Ability goal to 44/50
- **THEN** the Ability goal does not depend on the Ascension goal

### Requirement: Default targets skip reached and taken targets

When a goal type is enabled, its target SHALL default to the first step above the unit's current value that no in-flight goal of the same unit and type already holds. If every step above the current value is taken or none exists, the target SHALL default to the first step above the current value and the slot conflict SHALL be shown. This rule SHALL apply to Rank (rank plus additional target), Ascension and Ability (each track); an Ascension target SHALL never default to the current progression.

#### Scenario: Ascension defaults to the next step

- **GIVEN** Incisus is Legendary with three red stars and has no Ascension goal
- **WHEN** the user enables Ascension
- **THEN** the target is Legendary with four red stars and no "already reached" message is shown

#### Scenario: Rank skips taken targets

- **GIVEN** Incisus is Gold II and has in-flight Rank goals ending at Gold III and Diamond I
- **WHEN** the user enables Rank
- **THEN** the target defaults to Diamond II and no slot conflict is shown

### Requirement: Target pickers mark targets that are already a goal

In the create sheet's target pickers, a target that an in-flight goal of the same unit and type already holds SHALL be shown as unavailable, with visible text saying it is already a goal, and SHALL NOT be selectable.

#### Scenario: Taken target in the Rank picker

- **GIVEN** Incisus has an in-flight Rank goal ending at Gold III
- **WHEN** the user opens the Rank target picker
- **THEN** Gold III is shown with the text "Already a goal" and cannot be selected

### Requirement: An existing Unlock goal disables Unlock

The Unlock goal type SHALL be disabled when the unit already has an in-flight Unlock goal. Its hint SHALL state that the unit already has an Unlock goal and SHALL offer to open that goal. Selecting Rank or another type that needs the unit unlocked SHALL then not suggest a new Unlock goal.

#### Scenario: Morvenn Vahl already has an Unlock goal

- **GIVEN** Morvenn Vahl is locked and has an in-flight Unlock goal
- **WHEN** the user selects Morvenn Vahl
- **THEN** Unlock is disabled, the hint says she already has an Unlock goal with an action that opens it, and enabling Rank does not offer to also create an Unlock goal

### Requirement: Goal-type hints name the unit kind

Goal-type hints and messages that refer to the unit SHALL use wording that matches the unit's kind: Character or Machine of War.

#### Scenario: Machine of War already owned

- **WHEN** the user selects an owned Machine of War such as the Exorcist
- **THEN** the disabled Unlock hint refers to a Machine of War, not a character

### Requirement: Upgrade quantities are validated inline and show the owned count

Each Upgrade material row SHALL show how many of that material the account owns beside the target quantity. A quantity that is empty, not a whole number, below 1 or above 10,000 SHALL NOT be clamped or replaced silently. It SHALL block submission with an inline message on that row. A quantity at or below the owned count SHALL show a non-blocking warning on that row that the target is already met.

#### Scenario: Cleared quantity

- **WHEN** the user clears the Holy Chaplet quantity
- **THEN** the field stays empty, that row shows the quantity error, and submission is blocked

#### Scenario: Target already met

- **GIVEN** the account owns 13 Holy Chaplets
- **WHEN** the user sets the Holy Chaplet quantity to 10
- **THEN** the row shows "own 13" and a warning that the target is already met, and submission is still allowed

### Requirement: The review lists each goal with its target

The "What will be created" review SHALL list each goal the submission would create, in the same order as the goal-type cards, with its start and target, for example "Rank: Gold II → Diamond II". Prerequisite goals SHALL be marked as prerequisites. While the form has a blocking problem, the project estimate SHALL state that the estimate appears once the problems are fixed instead of showing a loading state. The estimate SHALL be labelled as the time until the selected project is done.

#### Scenario: Two goals in the review

- **WHEN** the user enables Ascension (Legendary three red stars to four red stars) and Rank (Gold II to Diamond II) for Incisus
- **THEN** the review lists "Ascension: Legendary ★★★ → ★★★★" and "Rank: Gold II → Diamond II" in card order

#### Scenario: Invalid form

- **WHEN** the form has a blocking problem
- **THEN** each project's estimate line says the estimate appears once the problems are fixed, and no "calculating" text is shown

### Requirement: A newly enabled goal-type card is brought into view

When the user enables a goal type, the sheet SHALL scroll so that the new card's header is visible, unless it is already fully visible. It SHALL NOT move keyboard focus.

#### Scenario: Mobile enable

- **GIVEN** a viewport below 768px with the goal-type selector at the top of the visible body
- **WHEN** the user enables Rank
- **THEN** the body scrolls until the Rank card's header is visible, and focus stays on the Rank checkbox

### Requirement: Every preview section states what it has

Each preview section in a goal-type card SHALL show exactly one of these states:

- loading;
- failed;
- not applicable, with the reason;
- its content.

It SHALL NOT render as an empty box.

#### Scenario: Machine of War Ability resources

- **WHEN** the user enables Ability for the Exorcist and its resource preview has nothing to list
- **THEN** the "Resources needed" section states why, for example that no upgrades are needed for the selected levels, rather than showing an empty box

### Requirement: The desktop create dialog does not move as goal types change

At 768px and wider, the create dialog SHALL open at a fixed height, the smaller of its maximum height and the viewport height less its margins. It SHALL NOT change height or position when goal types are enabled or disabled, or when previews load; extra content SHALL scroll inside the dialog.

#### Scenario: First goal type does not move the dialog

- **GIVEN** the desktop create dialog is open for Incisus with no goal type enabled
- **WHEN** the user enables Rank
- **THEN** the dialog's top edge and height stay the same

### Requirement: The desktop create dialog keeps status and review in view

At 768px and wider, the create dialog body SHALL have a scrolling main column, holding the goal-type selector and then the enabled goal cards, and a side column that stays in view while the main column scrolls, holding the current status and the "What will be created" review. With no goal type enabled, the main column SHALL show an empty state asking the user to choose a goal type.

#### Scenario: Review stays visible

- **GIVEN** Ascension, Ability, Upgrade and Rank are enabled
- **WHEN** the user scrolls the main column to the Rank card
- **THEN** the current status and the review stay in view in the side column

#### Scenario: Nothing chosen yet

- **WHEN** the dialog opens with no goal type enabled
- **THEN** the main column shows the empty state below the selector

### Requirement: Goal cards collapse to a one-line summary

On desktop and mobile, at most one goal card SHALL be expanded. Enabling a goal type, or activating a collapsed card's header, SHALL expand that card and collapse the others. A collapsed card SHALL show one line with its goal type's icon and name, its start → target, and its number of blocking problems when it has any.

#### Scenario: Enabling a second type

- **GIVEN** the Rank card is expanded
- **WHEN** the user enables Ascension
- **THEN** the Ascension card is expanded, and Rank collapses to "Rank · Gold II → Diamond II"

#### Scenario: Collapsed card shows its problem count

- **WHEN** the Upgrade card is collapsed and has no material
- **THEN** its summary line shows one problem

### Requirement: Goal card headers set cards apart and open on problems

Each goal card SHALL start with a header row, visually set off from its fields, that names its goal type, so adjacent cards are told apart while expanded. Following a problem from the issue summary SHALL expand that problem's card before moving focus to its field.

#### Scenario: Problem on a collapsed card

- **GIVEN** the Upgrade card is collapsed and has no material
- **WHEN** the user follows its problem from the issue summary
- **THEN** the Upgrade card expands and focus moves to its material picker

### Requirement: Creation sets notes and priority

The create dialog SHALL let the user enter optional notes for each goal being created, within the same length limit as edit, and choose where the new goals sit in the global priority order. The priority choice SHALL default to the end of the order, which is today's behaviour. The created goals SHALL be saved with their notes and placed at the chosen position in the same request that creates them, keeping the order they have in the composer.

#### Scenario: Notes on one goal

- **WHEN** the user creates Rank and Ascension goals for Incisus with the note "For Guild Raid" on the Rank goal only
- **THEN** the Rank goal has that note and the Ascension goal has none

#### Scenario: Priority at the top

- **GIVEN** the user has 12 in-flight goals
- **WHEN** they create two goals with priority set to the top
- **THEN** the new goals hold positions 1 and 2 in composer order, and the earlier goals move down by two

#### Scenario: Default priority

- **WHEN** the user creates a goal without changing priority
- **THEN** it is placed after every existing in-flight goal

### Requirement: Mobile creation is a three-step flow

Below 768px, the create sheet SHALL show one step at a time, with a step indicator naming all three steps and marking the current one:

1. **Unit:** the unit picker and full current status.
2. **Goals:** a one-line status summary, the goal-type selector, goal cards and prerequisite suggestions.
3. **Review:** projects, priority, "Create paused", "Create another goal", and "What will be created" with its estimate.

#### Scenario: Plain launch

- **GIVEN** a viewport below 768px
- **WHEN** the user opens creation from the Goals page's Create Goal action
- **THEN** the Unit step is shown and the indicator marks step 1 of 3

#### Scenario: Desktop unchanged

- **GIVEN** a viewport of 768px or wider
- **WHEN** creation opens
- **THEN** it shows the single two-pane dialog with no step indicator

### Requirement: Mobile step navigation keeps values

On mobile the footer SHALL hold one row: Back (Close on the first step) on the left, and Next on the right, or "Create goal" on Review. Creation SHALL start at Unit, or at Goals when launched with a unit. Moving between steps SHALL keep every entered value.

#### Scenario: Launch with a unit

- **GIVEN** a viewport below 768px
- **WHEN** creation is launched for Incisus from a Legendary Event leaderboard row
- **THEN** the Goals step is shown, and Back returns to the Unit step

#### Scenario: Values survive Back

- **GIVEN** the user enabled Rank with target Diamond II and moved to Review
- **WHEN** they press Back
- **THEN** the Goals step shows Rank with target Diamond II

#### Scenario: Create another returns to Unit

- **GIVEN** a viewport below 768px and the user created goals for Hollan with "Create another goal" checked
- **WHEN** the creation succeeds and the form preselects the first Character again
- **THEN** the Unit step is shown with that Character, so the next goals are never made for a unit the user did not see picked

### Requirement: A mobile step with problems cannot be left forward

On the mobile Goals step, Next SHALL be unavailable while no goal type is enabled or any enabled goal has a blocking problem. The issue summary SHALL list those problems beside Next, and following one SHALL expand its card and focus its field. Back SHALL always be available.

#### Scenario: Upgrade without material

- **GIVEN** the Goals step with Upgrade enabled and no material chosen
- **THEN** Next is unavailable and the issue summary lists the missing material
- **WHEN** the user chooses a material
- **THEN** Next becomes available

#### Scenario: No goal type

- **WHEN** the Goals step has no goal type enabled
- **THEN** Next is unavailable and the empty state says to choose a goal type

### Requirement: Goal creation respects the per-type goal cap

The API keeps at most 200 non-archived goals of each goal type. Goal creation SHALL count the loaded non-archived goals of each type plus the goals of that type in the request. When a type would pass 200, the form SHALL show a translated issue naming the type and the cap in that type's card and SHALL NOT submit.

#### Scenario: Rank goals are at the cap

- **WHEN** the account has 200 non-archived Rank goals and the user configures a Rank goal
- **THEN** the Rank card shows "You already have 200 Rank goals that are not archived" and Create is blocked
- **AND** no request is sent

### Requirement: A goal or project cap refusal reads as translated copy

A `goalLimitReached` from the API (the loaded list was stale) SHALL show translated copy in the create form instead of the server text, and the draft stays. The Legendary Event plan wizard SHALL show the same copy on a failed goal item, and the project-cap copy on a failed project item.

#### Scenario: The API refuses at the cap

- **WHEN** creating returns 400 `goalLimitReached`
- **THEN** the form shows the translated cap message, not the server text, and stays open with its draft

### Requirement: The create request carries only what the API accepts

The create request SHALL carry, in each goal's snapshot, only Game Catalog upgrade ids, each at most once, trimmed, non-blank and at most 128 characters, and at most 250 entries per list. Every `dependsOnIndex` SHALL hold distinct indices. An Upgrade target list is sent only on the Upgrade goal.

#### Scenario: An unresolvable material is left out of the snapshot

- **WHEN** the rank preview holds an id the catalog's upgrades do not contain
- **THEN** the snapshot's resource lists omit it

#### Scenario: A repeated id is sent once

- **WHEN** the preview lists the same material twice
- **THEN** the snapshot lists it once, with its first entry's counts

### Requirement: Ability goals stay available past the rarity cap

The creation form SHALL offer the Ability goal type for an owned unit unless both ability tracks are already at the highest ability level (60). A unit whose tracks are at its current rarity's cap SHALL still be offered Ability, and a target above that cap SHALL get the Ascension prerequisite suggestion.

#### Scenario: Legendary unit at its rarity cap

- **GIVEN** a Legendary unit (ability cap 50) with both abilities at 50
- **WHEN** the owner opens the creation form for it
- **THEN** the Ability goal type is available, and a target of 60 adds the suggested Ascension prerequisite

#### Scenario: Both abilities at the highest level

- **GIVEN** a unit with both abilities at 60
- **THEN** the Ability goal type is unavailable and the form says its abilities have reached the maximum level

### Requirement: Create goal points to Collection for goals on many units

The Create goal dialog SHALL show, under its title, "Goals for many units? Select them in Collection", where "Select them in Collection" links to My Game > Collection opened in select mode. Following the link SHALL close the dialog. Collection SHALL open in select mode only for a signed-in user and only when reached through that link, not from its URL.

#### Scenario: Picking units by trait for one goal

- **GIVEN** a signed-in player in the Create goal dialog who wants the same goal for every Psyker
- **WHEN** they follow "Select them in Collection"
- **THEN** the dialog closes and Collection opens with select mode on, where they can filter by Psyker, select all shown and create the goals in one step

### Requirement: The form's starts follow the synced unit

When a sync changes the selected unit's rank, progression or ability levels while the creation form holds it, the Rank, Ascension and Ability starts SHALL move to the new levels. A target the user picked SHALL be kept while it is above the new start. When the API refuses a creation with `validation`, the form SHALL stay open with its draft and SHALL start a player-data sync.

#### Scenario: Synced on another device

- **GIVEN** the form shows Bellator from Silver3 to Gold3, and another device has synced Bellator at Gold1
- **WHEN** the roster syncs
- **THEN** the form shows Gold1 to Gold3

#### Scenario: Target already reached

- **GIVEN** the form shows an Ascension target the unit has already reached on another device
- **WHEN** the API refuses the creation
- **THEN** the form stays open, the roster syncs, and the target moves above the new start

#### Scenario: Only another level changed

- **GIVEN** the form shows Bellator from Silver3 to Gold1 with a Row 1 additional target
- **WHEN** a sync raises only an ability level
- **THEN** the Rank target stays Gold1 with Row 1

#### Scenario: Unit unlocked on another device

- **GIVEN** the user filled Rank and Ability targets for a unit this device shows as locked
- **WHEN** a sync shows the unit as owned, below those targets
- **THEN** the starts move to its levels and the targets stay
