# legendary-event-teams Specification

## Purpose

Defines the per-lane Teams section of a Legendary Event page: the team card, the team editor and how covered objectives are derived, the clear-depth input, ordering, and how the client persists the plan through the API with its single-revision conflict contract.

## Requirements

### Requirement: Each Event board lane column has a Teams section with one card per team

Each lane column of the Teams tab's Event board SHALL show a Teams section headed **Selected teams**, under its unit table, with Suggest teams and Create team on one row under the heading and the lane's Sort on a row of its own below them, listing that lane's teams in the order of the lane's sort (see "A lane's teams follow a sort") as one card per team. A card SHALL show the team name, its members in position order as unit chips five across the card (the `legendary-events-hub` unit chip's card layout, following the unit tile view, with rank shading per the Rank shading setting and the unit details) with a count badge ("N/5") whenever fewer than five members, the reserve member when present as a sixth chip with a dashed border, labelled as the reserve, a **coverage strip** beside the team name when the card is at least 28rem wide, and on a line of its own under the name on narrower cards, never squeezing the name out (so five named member chips keep a line of their own), with one fixed slot per lane objective in objective order (an objective the current members derive shows its icon and points; any other objective shows faint and does not count toward points, even when the team stores it, so a card never shows an objective its members don't meet as covered, and teams scan down by column), the clear depth as a **depth pill** in the card header that starts after the battles the team's covered objectives have already cleared ("4–9" when battles 1–3 are cleared for them, "1–9" when none are; skipping battles cleared after one they missed, "4, 12" when battles 1–3 and 5–11 are cleared within a depth of 12, shortened to the first run and a count past two runs, "4 +3"; "Cleared" when the depth adds nothing past them; "No depth" when null; "Can't clear" at depth 0; read as "Battles 4–9 to play" or "Battles 4, 12 to play" by assistive technology), in the caution colour when within 10% of the next battle, which is a button that opens the depth editor (see "Clear depth is a manual stepper per run"), a **depth bar** of one segment per lane battle, every battle already cleared grey wherever it sits and the rest filled through the depth, toned (set by you, or within 10% of the next battle), then one **summary line** under the bar ("1–3 cleared · safe to 7 · 8–9 likely · 112 pts left"; when a missed battle splits the cleared ones, they read as runs and each band names only the battles in it still to play, "1–3, 5–11 cleared · 4 safe · 12 likely"; the points per the points-left requirement). The depth editor's breakdown and the team editor's depth pill SHALL read cleared battles the same way, a **Details** fold with the team's **total power** and the last-run line, and an actions menu with Edit and Delete. A card SHALL offer no manual reordering (no drag handle, no Move up / Move down). The same team SHALL never be rendered more than once, whatever the number of objectives it covers. The section SHALL carry an explicit **Create team** button: in its header once the lane has a team, and as the one action of the lane's empty state while it has none; no scroll, swipe or other gesture SHALL create or open a team. A member chip SHALL be a button that opens the member's details (see the `legendary-events-hub` details requirement).

#### Scenario: Teams render in order on a lane

- **GIVEN** Alpha has teams "Melee" (order 0) and "Flyers" (order 1), the token plan plays Melee first, and Beta has one team
- **WHEN** the user opens the Alpha tab
- **THEN** the Teams section lists Melee then Flyers, each once, and nothing from Beta

#### Scenario: Partial team shows its count

- **GIVEN** a team with three members
- **WHEN** its card renders
- **THEN** three member chips and a "3/5" badge show, and the card is not styled as an error

#### Scenario: Members show as named chips

- **GIVEN** a team whose members include `templHelbrecht`, owned at Legendary with 4 red stars, rank Diamond 1, active 8 and passive 8, and whose reserve is `templAncient`, not owned
- **WHEN** its card renders in English
- **THEN** the members show five across the card, and Helbrecht's chip shows his portrait with an "L" badge and the Diamond 1 rank icon at its corner, "Helbrecht" under it, and "A8" and "P8" side by side under the name
- **AND** the reserve shows as a sixth, locked "Thoread" chip with a dashed border, labelled as the reserve

#### Scenario: Members follow the unit tile view

- **GIVEN** the player hid Passive ability in the Legendary Event unit tile view
- **WHEN** a team card renders
- **THEN** no member chip shows a "P" level

#### Scenario: An objective the members don't meet

- **GIVEN** an Alpha team stores the Flying objective but none of its members is Flying
- **WHEN** its card renders
- **THEN** Flying shows faint on the coverage strip, like an objective the team doesn't cover, and its points are not counted

#### Scenario: Depth pill

- **GIVEN** a team with a displayed depth of 9 on an 18-battle lane
- **WHEN** its card renders
- **THEN** its header shows a "1–9" pill read as "Battles 1–9 to play", and the depth bar fills nine segments

#### Scenario: Depth pill after cleared battles

- **GIVEN** a team whose covered objectives are cleared in battles 1–3, with a manual depth of 7
- **WHEN** its card renders
- **THEN** the pill reads "4–7", the bar's first three segments are grey and the next four filled, and the summary line reads "1–3 cleared · to 7, set by you"
- **WHEN** the user presses the pill
- **THEN** the depth editor opens

#### Scenario: Toolbar rows

- **GIVEN** Alpha has two teams
- **WHEN** the Teams section renders
- **THEN** it is headed "Selected teams", Suggest teams and Create team share the row under it, and Sort sits on its own row below

#### Scenario: Points per battle on the card

- **GIVEN** an Alpha team covering objectives worth 20 and 25, with a displayed depth of 2, on a lane whose first two battles have battle points 32 and 28 and defeat-all 32, and no synced progress
- **WHEN** its card renders
- **THEN** its summary line ends "274 pts left": battle 1 is 32 + 32 + 32 + 20 + 25 = 141 and battle 2 is 28 + 28 + 32 + 20 + 25 = 133

The total power SHALL be the sum of the non-reserve members' power (the `character-combat-power` estimate at their synced state, items included), without horde-mode multipliers; a member the roster does not hold adds 0 and is covered by the card's "not counted" note. It SHALL be labelled "Team power" with locale digit grouping, and it SHALL update when the roster syncs or the members change. While the roster or the `unit-power` dataset is loading it SHALL show a placeholder dash. When the roster could not be read, or power data is unavailable for any owned member, it SHALL show "—" with an accessible reason rather than a partial sum. On mobile the total power SHALL sit on the same line as the points left.

#### Scenario: Total team power on the card

- **GIVEN** a team on Uthar Alpha of `ultraCalgar`, `ultraTigurius`, `ultraTitus`, `ultraApothecary` and `ultraEliminatorSgt`, owned as in the `legendary-event-clear-estimates` worked example (21,675; 16,672; 21,883; 24,753; 13,912), with Tigurius in a horde-mode tier of 1.2
- **WHEN** its card renders
- **THEN** it shows "Team power 98,895": the plain sum, without the 1.2 multiplier the estimate uses

#### Scenario: Reserve and locked members

- **GIVEN** the same team where `ultraTitus` is not owned and one further unit is the reserve
- **WHEN** its card renders
- **THEN** it shows "Team power 77,012", and neither the reserve nor Titus is counted

#### Scenario: Power data unavailable

- **GIVEN** the `unit-power` dataset failed to load
- **WHEN** a team card renders
- **THEN** Team power shows "—" with the reason "Power data unavailable" for screen readers, and the rest of the card is unchanged

#### Scenario: A missed battle splits the battles left

- **GIVEN** a team whose covered objectives are cleared in battles 1–3 and 5–11 but not in battle 4, with an estimate that clears safely to 10 and likely to 12
- **WHEN** its card renders
- **THEN** the depth pill reads "4, 12", the bar shows battles 1–3 and 5–11 grey, battle 4 solid and battle 12 striped, and the summary reads "1–3, 5–11 cleared · 4 safe · 12 likely"

### Requirement: Clear depth is a manual stepper per run

A card's **depth editor** (opened from its depth pill: a content-height sheet on a phone, a narrow dialog on desktop, closed with Done) and the team editor SHALL expose the clear depth of the current run as a stepper bounded 1..(lane battle count) with a clear control that sets it to null. The current run SHALL be the event's resolved run (`legendary-event-run-resolution`): the run in progress, else the next run to start, and run 1 when the run is unknown. Every depth write SHALL carry that run, so a depth set during another run is kept. Any value set by the user SHALL be stored with source `manual`. The depth editor SHALL say whether the depth is Estimated or Set by you and break it down: the battles already cleared for the team's objectives, the ones it clears safely, the likely ones (with the margin above the last), the ones at best, and the first battle it falls short of with its shortfall. From a card, each stepper change SHALL show at once, and a rapid run of changes SHALL be sent as one write carrying the final value once the changes settle; a run that ends on the starting value SHALL send nothing. When the current run has no manual depth and a clear estimate exists (see `legendary-event-clear-estimates`), the stepper SHALL show the estimate marked "estimated" with its margin line ("N% above battle n · M% short of battle n+1"), and − or + SHALL start from the estimate and store a manual depth. When a manual depth exists and an estimate exists, the editors SHALL offer **Use estimate (n)** that clears the current run's manual depth. An estimated depth of 0 SHALL read "Not enough for battle 1 yet". Members that are not owned SHALL be noted as not counted. The estimate SHALL never be written to the API; the `estimate` source is not used by this client. Every depth write SHALL report the estimate shown at the time (or none) with the analytics event.

#### Scenario: Depth set from the card

- **GIVEN** a team with no depth on an 18-battle lane and no estimate available
- **WHEN** the user opens the card's depth editor and presses + three times in quick succession
- **THEN** the editor shows 1, 2 then 3 as they are pressed, and once the presses settle one write saves the team with `run` 1, `expectedBattleClears` 3 and source `manual`

#### Scenario: Depth is per run

- **GIVEN** a team with a run-1 depth of 7, the synced progress says the event is in run 2, and no estimate is available
- **WHEN** the card renders
- **THEN** its pill reads "No depth", and setting 9 in its depth editor saves `run` 2 while the run-1 depth of 7 is still in the plan

#### Scenario: Depth cleared

- **WHEN** the user clears the depth and no estimate is available
- **THEN** the pill reads "No depth" and the team is saved with a null depth and null source for the current run

#### Scenario: Estimate shown without a manual depth

- **GIVEN** the worked Uthar Alpha team with an estimated depth of 6 and no manual depth for the current run
- **WHEN** the card renders
- **THEN** its depth editor shows 6, Estimated, with battle 6 likely 12% above it and battle 7 37% short, and nothing is written

#### Scenario: Override from the estimate

- **GIVEN** that card
- **WHEN** the user presses + once
- **THEN** the editor shows 7, Set by you, one write saves `expectedBattleClears` 7 with source `manual`, and the analytics event carries `estimate` 6

#### Scenario: Use estimate

- **GIVEN** a team with a manual depth of 9 for the current run and an estimate of 6
- **WHEN** the user presses Use estimate
- **THEN** the current run's depth is saved as null and the editor shows 6, Estimated

#### Scenario: Roster change moves the estimate, not the manual value

- **GIVEN** a team with a manual depth of 7 and an estimate of 6
- **WHEN** a sync raises a member's rank so the estimate becomes 8
- **THEN** the card still shows 7 and its depth editor offers Use estimate (8), and no write happens

### Requirement: The plan is persisted through the API with one revision

The client SHALL read the plan for the current event once per page through a query. Writes SHALL go out one at a time, each sending `expectedRevision` (the revision of the last plan the server returned) and adopting the plan the server returns; a plan read that is older than the plan already shown SHALL NOT replace it. Reorder, delete and depth changes SHALL apply optimistically; create and edit SHALL wait for the server. When the server answers 409 with `issueCode` `legendaryEventPlanStale` or `legendaryEventOrderSetMismatch`, the client SHALL adopt the plan from the response body, show one message saying the plan was reloaded, discard writes queued behind the conflicting one without sending them (they count as not applied), keep any open editor draft, and make no retry on its own. Any other failure SHALL roll back optimistic state and show a translated error message, never the server's raw message. A team SHALL survive a page reload and a Tacticus sync.

#### Scenario: Stale revision during edit

- **GIVEN** the editor is open on a plan at revision 3 and another device moved it to revision 4
- **WHEN** the user saves
- **THEN** the card list reflects revision 4, a message says the plan was reloaded, and the editor is still open with the user's draft and says this save was not applied

#### Scenario: Reload keeps the team

- **GIVEN** the user created a team
- **WHEN** they reload the page
- **THEN** the team is listed with the same members, objectives and depth

### Requirement: Teams section states are distinct

The section SHALL not render when the user is signed out. While the plan, the catalog units or the synced progress (which decides the current run) are loading, the section SHALL show a skeleton card, so no depth edit or editor opens against the default run before the synced run is known. When the plan or the catalog units fail to load the section SHALL show an inline error with a Retry action that re-reads whichever failed, while the rest of the lane tab renders normally. When the plan loads with no team on the lane the section SHALL show an empty line naming the lane plus Create team.

#### Scenario: Plan load failure

- **WHEN** the plan request fails
- **THEN** the Teams section shows an error with Retry and the progress grid and leaderboard below it still render

#### Scenario: Retry re-reads what failed

- **GIVEN** the plan loaded but the catalog units failed
- **WHEN** the user presses Retry
- **THEN** the catalog units are read again and the section renders the teams once they load

#### Scenario: Waiting for the current run

- **GIVEN** the plan has loaded and the synced progress is still loading
- **WHEN** the lane tab renders
- **THEN** the Teams section shows its skeleton and no depth stepper until the synced progress has loaded

#### Scenario: Empty lane

- **GIVEN** the plan loaded and Gamma has no team
- **WHEN** the user opens Gamma
- **THEN** the section says no teams are on Gamma yet and shows Create team

### Requirement: A team card shows what the same team cleared last run

When the event has a previous run (see `legendary-event-run-history`) whose teams snapshot contains a team with the same id on this lane, that team's card SHALL show "Last run: cleared up to battle N" in its Details fold, with N the team cleared battle derived from the previous record. A team absent from the snapshot (created since) SHALL show no line. The line SHALL NOT change the depth stepper's value or default, and SHALL be absent while records load or when their read failed.

#### Scenario: Same team as last run

- **GIVEN** the previous run's snapshot has Alpha team "Melee" (same id) cleared up to battle 3
- **WHEN** the Alpha tab renders Melee's card
- **THEN** the card's Details read "Last run: cleared up to battle 3", and the stepper still shows the current run's depth

#### Scenario: New team

- **GIVEN** a team created after the previous run
- **WHEN** its card renders
- **THEN** no last-run line is shown

### Requirement: A team shows a readable name wherever it is named

A team whose stored name is empty or equals its lane id (case-insensitive, such as the "alpha" a V1 import stored) SHALL be shown by its covered objective labels joined by " · ", or "Team N" (its 1-based position in the lane) when it covers none; any other stored name is shown as stored. This display name SHALL be used on the team card, the token plan, the Next token card and its prompts, upgrade-impact rows and the last-run team lines.

#### Scenario: Imported team named after its lane

- **GIVEN** Uthar Alpha holds a team stored as "alpha" covering Max 2 Hits and Melee
- **WHEN** its card renders and a depth prompt names it
- **THEN** the card title reads "Max 2 hits · Melee" and the prompt reads "Set how far Max 2 hits · Melee clears"

#### Scenario: A chosen name is kept

- **GIVEN** a team stored as "Melee rush"
- **WHEN** it is shown anywhere
- **THEN** it reads "Melee rush"

#### Scenario: No objectives

- **GIVEN** the second Alpha team is stored as "alpha" and covers no objective
- **WHEN** it is shown
- **THEN** it reads "Team 2"

### Requirement: Editing a team named after its lane offers the readable name

Opening the editor on a team whose stored name is empty or equals its lane id SHALL prefill the name field with its display name. Saving then stores that name; the stored name is never changed by display alone.

#### Scenario: Edit and save

- **GIVEN** Uthar Alpha's team stored as "alpha" covering Max 2 Hits and Melee
- **WHEN** the user opens it in the editor and saves without touching the name
- **THEN** the name field showed "Max 2 hits · Melee" and the team is saved with that name

#### Scenario: Display alone changes nothing stored

- **WHEN** the team card renders the display name
- **THEN** no write is sent and the stored name stays "alpha"

### Requirement: A team card shows the points it has left within its depth

A card's points figure SHALL be the lane reachable points (`legendary-event-upgrade-impact`) of that team alone over battles 1..its displayed depth on the synced progress, read as "N pts left" at the end of the card's summary line, which already names the battles. Other teams are not deducted. Without a usable depth, or with nothing left, the line SHALL show no points (see scenarios).

Assumptions:

- Each award is earned once per battle across the event.
- Loading or failed progress counts as nothing cleared.

#### Scenario: Worked example on Lysander Alpha

- **GIVEN** Lysander Alpha (battle points 32, 28, 33, 37, 44, 48, 45, 48, 44, 46, 48, 47, 48, 49, ...; defeat-all 32; Eviscerate 75, Suppressive Fire 95, Flying 80, Min 5 Hits 85, No Resilient 40) with synced progress where battles 1–13 have defeat-all and No Resilient cleared and full kill and high scores, Eviscerate cleared in battles 5 and 6, Flying cleared nowhere, and battle 14 onward untouched
- **AND** a team "Flying · No Resilient" covering Flying and No Resilient with an estimated depth of 11
- **WHEN** its card renders
- **THEN** each of battles 1–11 has kill score 0, high score 0, defeat-all 0, No Resilient 0 and Flying 80 left, so its summary line ends "880 pts left"

#### Scenario: A deeper team earns from the battles past the cleared ones

- **GIVEN** the same progress and a team covering No Resilient with an estimated depth of 14
- **WHEN** its card renders
- **THEN** battles 1–13 add 0 and battle 14 adds 49 + 49 + 32 + 40 = 170, so its summary line ends "170 pts left"
- **AND** the No Resilient chip is not marked cleared, because battle 14 has it open

#### Scenario: Partially cleared objective

- **GIVEN** the same progress and a team covering Eviscerate with an estimated depth of 11
- **WHEN** its card renders
- **THEN** Eviscerate is open in battles 1–4 and 7–11, so its summary line ends 9 × 75 = "675 pts left", and the Eviscerate chip is not marked cleared

#### Scenario: No depth

- **GIVEN** a complete team with no manual depth and no estimate
- **WHEN** its card renders
- **THEN** the summary line reads "no depth set" with no points

#### Scenario: Depth 0

- **GIVEN** a complete team whose estimate is 0 clears
- **WHEN** its card renders
- **THEN** the summary line reads "can't clear battle 1 yet" with no points

#### Scenario: Incomplete team

- **GIVEN** a team with fewer than three members
- **WHEN** its card renders
- **THEN** the summary line shows no points

### Requirement: Team editor covers the objectives its members derive

The team editor (Create team or Edit; dialog on desktop, sheet on mobile) SHALL offer the lane's allowed units (`legendary-event-team-editor-workflow`) for up to five members in selection order plus one reserve. Covered objectives SHALL be those every non-reserve member satisfies, read-only, and SHALL be what is saved.

#### Scenario: Coverage follows the members

- **GIVEN** units A and B both satisfy Melee and Min 5 Hits and only A satisfies No Resilient
- **WHEN** the user selects A then B
- **THEN** after A the default name reads "Alpha · Melee · Min 5 Hits · No Resilient"; after B "Alpha · Melee · Min 5 Hits"

#### Scenario: Sixth member is refused

- **GIVEN** five members are selected
- **WHEN** the user taps a sixth unit
- **THEN** the selection is unchanged and the Team n/5 count draws attention

#### Scenario: Reserve does not affect coverage

- **GIVEN** members A and B cover Melee and the reserve unit does not satisfy Melee
- **WHEN** the reserve is set
- **THEN** Melee stays covered

#### Scenario: Picker respects the lane

- **WHEN** the editor opens on Beta
- **THEN** only units allowed on Beta are listed and the objective chips are Beta's

#### Scenario: Name, Save and failures are unchanged

- **WHEN** the user edits a team
- **THEN** the name defaults to the covered labels joined by " · " (or "Team N") and is editable, 1–60 characters
- **AND** Save is unavailable below three non-reserve members (`legendary-event-team-size`) and while saving
- **AND** the editor closes only once a save succeeds (or stays open for Save and add another), keeps the draft after a failure, and after a conflict says the save was not applied because the plan was reloaded

#### Scenario: Saved team with an objective it no longer stores

- **GIVEN** a saved team whose members derive Melee and Min 5 Hits but whose stored objectives are only Melee
- **WHEN** it is edited and saved without changes
- **THEN** the editor's default name lists Melee and Min 5 Hits, and the saved team stores both

### Requirement: A lane holds at most 50 teams

When a lane already holds 50 teams, Create team SHALL be disabled with a translated note beside it. Every path that creates a team (Create team, an accepted suggestion, adding a unit from the leaderboard) SHALL check the plan's confirmed teams for that lane and SHALL NOT send the request at the cap; it shows a translated toast instead. A `legendaryEventTeamLimitReached` from the API SHALL show the same toast. The plan stays as it was.

#### Scenario: The lane is full

- **WHEN** the Alpha lane holds 50 teams
- **THEN** Create team is disabled and the note says the lane holds the maximum of 50 teams
- **AND** saving a team from a suggestion sends nothing and toasts the cap

### Requirement: A lane's teams follow a sort

Each lane's Teams section SHALL show, once it holds more than one team, a **Sort** menu in its header with: **Run order** (the default: the order the token plan plays the teams, by each team's first token; a team with no token follows the played ones), **Most points** (the most points left within its depth first), **Deepest battle** (the furthest displayed depth first), **Most objectives** (the most objectives the members derive first) and **Weakest first** (the teams that can't clear battle 1 first, then the teams within 10% of their next battle, then the shortest depth, teams with no depth last). An incomplete team SHALL always come last, and ties SHALL keep the stored order. The pick SHALL apply to every lane and be remembered per browser (`legendaryEvents.teamsSort`). Sorting SHALL NOT change the stored order. A depth edit (the stepper or Use estimate) SHALL NOT move the cards: the lane holds its order from that edit until another sort is picked or the lane's teams change (a team created or deleted), or the page is opened again.

#### Scenario: Run order by default

- **GIVEN** Alpha has teams A (order 0) and B (order 1) and the token plan plays B before A
- **WHEN** the Teams section renders with no sort picked
- **THEN** it lists B then A, and the Sort menu reads Run order

#### Scenario: Most points

- **GIVEN** Alpha's team A has 300 points left and team B 500
- **WHEN** the user picks Most points
- **THEN** B lists before A, and after a reload the Sort menu still reads Most points

#### Scenario: A depth edit doesn't move the card

- **GIVEN** Alpha sorted by Deepest battle lists Melee (depth 5) then Flyers (no depth)
- **WHEN** the user steps Flyers' depth to 9
- **THEN** the list still reads Melee, Flyers; picking Run order and then Deepest battle again lists Flyers then Melee

#### Scenario: Incomplete team last

- **GIVEN** Alpha's team C has two members (incomplete) and the most points left
- **WHEN** the user picks Most points
- **THEN** C lists last

### Requirement: Covered objectives already cleared through a card's depth are marked

An objective is **cleared through depth D** when the synced progress has it cleared in every battle 1..D (D ≥ 1). On a team card (D = displayed depth), such a covered objective SHALL show a cleared mark ("Already cleared through battle D" for screen readers), stay visible, and not count toward points. With no depth nothing is marked.

#### Scenario: Card marks a spent objective

- **GIVEN** the Lysander Alpha worked example and the "Flying · No Resilient" team at depth 11
- **WHEN** its card renders
- **THEN** the No Resilient chip shows the cleared mark and reads "Already cleared through battle 11" to screen readers, and the Flying chip does not

#### Scenario: Depth past the cleared battles

- **WHEN** the team's depth changes from 11 to 14
- **THEN** the No Resilient mark disappears, because battle 14 has it open

### Requirement: The team editor keeps the team beside the unit list

The team editor SHALL keep its team in view beside the unit list (create team B, feedback Dec 10). On a phone (below 768px) the sheet body SHALL read Name, then the picker (search with its Options, objective chips, unit rows), and its footer SHALL hold the **team tray**: the members as portraits in team order (a tap removes that member; an empty slot shows as a dashed outline), the reserve slot (a dashed "+" that starts picking a reserve from the list; once set, the reserve's portrait, a tap removes it), "Team n/5" and the clear depth as a pill that starts after the battles the covered objectives have already cleared ("3–4" and "estimate" while no depth is set by hand), which opens the depth editor's content-height sheet over the create sheet; then Cancel and Save team. On desktop the dialog SHALL show the picker at the left and a team panel at the right that stays in view while the list scrolls: Name, Team n/5 with a row per member (portrait, name, remove) and the reserve row ("Add a reserve" when none), then Clear depth for the current run as a stepper with its estimate. The editor has no Covered objectives section: the covered objectives show in the default name and the chips.

#### Scenario: Desktop layout

- **WHEN** the editor opens at or above 768px
- **THEN** the team panel at the right shows Name, then Team 0/5, then Clear depth, beside the unit list, with no scrolling needed to reach it

#### Scenario: Mobile layout

- **WHEN** the editor opens below 768px
- **THEN** the sheet shows Name, then the search with Options (the Units control, Sort and Goals Preview fold under it, opening in the editor's own body), the objective chips in one row that scrolls sideways and the unit rows; the footer shows the tray and Cancel and Save team, the actions with touch targets of at least 44px

#### Scenario: Picking a reserve

- **GIVEN** a draft with three members
- **WHEN** the user presses the reserve slot (phone) or Add a reserve (desktop) and taps a unit in the list
- **THEN** that unit becomes the reserve, the list's taps add members again, and the reserve shows in the tray or panel

#### Scenario: Depth pill on a phone

- **GIVEN** a four-member draft covering objectives cleared in battles 1–2, estimated to battle 4
- **WHEN** the tray renders
- **THEN** its pill reads "3–4 estimate"; pressing it opens the depth editor over the create sheet, and a depth stepped there shows on the pill and is saved with the team
