## ADDED Requirements

### Requirement: Own upgrades

**Add an upgrade** on the Upgrades step SHALL open a dialog to pick a unit and a rank above the one it has. Before it is added, the dialog SHALL show the points it adds on top of the player's other own upgrades, when it is ready, its energy, whether it is ready after the run or changes no team, and the top suggestion in the same form (portrait, name, points, rank change, energy and ready date) to compare with. Closing the dialog SHALL return focus to **Add an upgrade**.

#### Scenario: Weaker than the suggestion

- **GIVEN** the top suggestion adds 440 points for 1,200 energy
- **WHEN** the user picks Ragnar to Diamond1, which changes no team
- **THEN** the dialog reads "+0 points" and says so, shows the top suggestion's points, energy and ready date, and still lets the user add it

### Requirement: Own upgrades lead the list

An added upgrade SHALL lead the list, marked "Yours" and ticked, whatever it adds; the suggestions SHALL be searched again on top of it. One that is not ready before the chosen run SHALL be listed last instead, under "Ready after run N starts" with that run's number, and change no other card. Its remove button SHALL take it out again, with its tick. Adding a unit that was left out SHALL bring it back. Create SHALL wait until the added upgrades are timed.

#### Scenario: Suggestions build on it

- **GIVEN** the user added Dante to Diamond1
- **WHEN** the search ends
- **THEN** Dante is first, marked "Yours" and ticked, and the points of the suggestions below count him as upgraded

#### Scenario: Too late for the run

- **GIVEN** the user plans run 2 and added an upgrade that is ready after it starts
- **WHEN** the search ends
- **THEN** it is the last card, under "Ready after run 2 starts", and the suggestions are the same as without it

### Requirement: Leaving a unit out of the suggestions

Each suggested upgrade SHALL have a **Don't suggest <unit>** button that searches again without the unit. Units left out SHALL be listed on the step with their portrait, each with a button that brings it back. They SHALL stay in their teams as they are now.

#### Scenario: Leave a unit out and bring it back

- **GIVEN** the first suggestion upgrades Calgar
- **WHEN** the user presses Don't suggest Calgar on it
- **THEN** no suggestion upgrades Calgar and he is listed as left out; bringing him back suggests him again

### Requirement: Planned ranks on the Teams step

A team member with a ticked upgrade SHALL be shown at its planned rank with a mark, and the team SHALL name these members and ranks in words.

#### Scenario: One member upgraded

- **GIVEN** a ticked upgrade takes Dante from Gold1 to Gold3
- **WHEN** a team with Dante shows on Teams
- **THEN** Dante has the Gold3 icon and a mark, and the team reads "Shown at the planned rank: Dante"

### Requirement: A lane without a team says what is missing

A lane with no team in the plan SHALL say why: how many more owned units that fit it are needed for a team of three, that the strongest ones lose its first battle, that its battles can't be estimated yet, or that teams there would add nothing. It SHALL link to the units of that lane on the event page.

#### Scenario: Too few units

- **GIVEN** the user owns one unit Beta allows
- **WHEN** Beta shows on Teams
- **THEN** it says 2 more units are needed and links to Beta's units

### Requirement: The wizard reopens on the plan just created

After Create, opening the event's wizard again SHALL start from that plan: its target, its run, its upgrades and none ticked beside them, so its teams match the stored ones, and without the suggested teams the user had removed. This SHALL last on this device until a unit in the roster changes, also through Update plan while the wizard is open, or the user starts over. **Just enough** and **Plan anyway** SHALL tick upgrades as for any plan. **Start over** SHALL be offered, and SHALL search as if the plan had not been created.

#### Scenario: Straight after Create

- **GIVEN** the user created a plan with three of the ten suggested upgrades
- **WHEN** they open the wizard again before any sync changed the roster
- **THEN** those three are ticked and no new team is suggested

#### Scenario: Start over from it

- **GIVEN** the wizard opened on the plan just created
- **WHEN** the user presses Start over and confirms
- **THEN** the wizard shows Target with the default target and ticks upgrades from a new search

#### Scenario: After an upgrade in the game

- **GIVEN** a sync has since raised a unit's rank
- **WHEN** they open the wizard
- **THEN** it searches from the roster and the stored teams as for any plan

## MODIFIED Requirements

### Requirement: Teams step undoes, edits and adds teams

Each removed team SHALL stay listed, struck through, with its own **Undo**; **Restore all** SHALL restore every removed team. **Edit** SHALL open the team editor on the draft team, Depth per run SHALL show as battles cleared out of the lane's battles. Keep / Replace SHALL show the number of the user's teams and of generated teams as a count badge after the label. **Create team** SHALL add a team to the lane. On desktop at or above 1024px the lanes SHALL be listed under each other, each team showing its five units side by side with their names; below that one lane shows at a time, picked with an Alpha / Beta / Gamma segmented control.

#### Scenario: Undo one removal

- **GIVEN** the user removed two Alpha teams
- **WHEN** they press Undo on the first
- **THEN** only that team returns, and the other stays removed

#### Scenario: Edited stored team

- **GIVEN** the user's stored team "Melee" in Alpha
- **WHEN** they edit it to swap one member and reach Review
- **THEN** Review lists "Update Melee in Alpha" and Create sends an update for it, not a removal and a creation

### Requirement: The draft survives leaving and reloading

The whole draft (target, run, ticked upgrades, own upgrades, units left out, run inputs, Plan anyway, team edits, additions and removals, step and visited steps) SHALL be kept for the browser tab until Create succeeds or the user starts over. Opening the wizard again SHALL continue it and say "This is the plan you started earlier" with **Start over**. A link that names another target SHALL plan that target and drop the kept ticks. Later reloads SHALL keep a target chosen since. Each event keeps its own draft. A draft SHALL only be continued by the account that made it, and signing out SHALL delete it. Start over SHALL ask first. A kept edit of a stored team SHALL be dropped when that team was changed elsewhere since.

#### Scenario: Leave and come back

- **GIVEN** the user picked Blue star, removed a team and is on Teams
- **WHEN** they open the event page and then the wizard again
- **THEN** no prompt appeared, and the wizard shows Teams with Blue star chosen and that team still removed

#### Scenario: Start over

- **GIVEN** a restored draft
- **WHEN** the user presses Start over
- **THEN** the wizard shows Target with the default target and no edits
