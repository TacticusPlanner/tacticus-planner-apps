## MODIFIED Requirements

### Requirement: Upgrade impact section on the Plan tab

The Plan tab SHALL render, between the Run forecast and the Token plan, one **Upgrade impact** section (a level-2 heading with an info button holding what it measures) whose card holds one part per lane in lane order (Plan has no lane selection), each led by a dot in the lane's colour and the lane's name, always open. Each lane's part SHALL show a summary derived from the rows ("4 upgrades add points · best +191", or the empty-state reason). Each row SHALL show the unit's portrait, localized name and goal badge, the step ("Unlock", "Rank to Gold II", "Ascension to Epic 3 red stars"), each affected team's depth change ("Four: battle 5 → 6") and the gain ("+191 points"). It SHALL also show a **Create goal** action that opens the shell's goal-creation sheet prefilled for that step (see `goal-creation-entry-points`). When the unit already has an Active goal whose target is at or beyond the step, the row SHALL show "In goals" instead of Create goal. The section SHALL NOT render on any other tab.

The body SHALL distinguish:

- estimates unavailable: "Needs clear estimates", per the `legendary-event-clear-estimates` data states;
- no teams on the lane: "Add a team to see which upgrades add points", with a **Go to Teams** button that opens that lane's Teams section;
- no positive rows: "No single next step adds points on this lane";
- loading: a skeleton.

#### Scenario: Every lane in one card

- **GIVEN** the worked example
- **WHEN** the Plan tab renders
- **THEN** the Upgrade impact card shows Alpha, Beta and Gamma in order, Alpha's summary reading "4 upgrades add points · best +191" above its rows, with nothing to expand

#### Scenario: Create goal from a row

- **WHEN** the user activates Create goal on Tigurius's row
- **THEN** the goal-creation sheet opens with Tigurius selected, goal type Ascension and target Epic:RedThreeStars

#### Scenario: Row already in goals

- **GIVEN** Tigurius has an Active Ascension goal to Legendary:RedThreeStars
- **WHEN** his row renders
- **THEN** it shows "In goals" and no Create goal action

#### Scenario: No teams

- **GIVEN** Beta has no teams
- **WHEN** the Plan tab renders
- **THEN** Beta's part reads "Add a team to see which upgrades add points" with a Go to Teams button that opens Beta's Teams section

#### Scenario: Desktop rows

- **WHEN** the section renders at or above 768px
- **THEN** each step is one row with columns unit, step, teams, points and a labelled Create goal button, with no horizontal page scroll

#### Scenario: Mobile rows

- **WHEN** the section renders below 768px
- **THEN** each step is a two-line card (unit and step, then teams and points) with an icon Create goal button whose accessible name includes the unit's name, with a touch target of at least 44px

### Requirement: Upgrade impact is in the event page tour

The event page tour SHALL include an **Upgrade impact** step on Plan right after the Token plan step, targeting the Upgrade impact section (`data-testid="legendary-event-upgrade-impact-section"`) on both forms. The Teams step's copy SHALL mention Suggest teams, and the eligibility leaderboard step's copy SHALL mention the row actions menu (Create goal, Add to new team). Step titles and content SHALL be localized in en/de/es/fr.

#### Scenario: Tour on desktop

- **WHEN** the event page tour runs at or above 768px
- **THEN** after the Token plan step, a step on Plan highlights the Upgrade impact section, and the following steps continue with the Battles heading and the run tab

#### Scenario: Tour on mobile

- **WHEN** the event page tour runs below 768px
- **THEN** the same step follows the Teams step, with its target scrolled into view below the sticky lane strip
