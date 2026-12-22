## MODIFIED Requirements

### Requirement: The header names the featured hero and their alliance

The event header SHALL show the featured hero's icon and localized name, resolved from the occurrence's `featuredCharacterId`. The name SHALL link to the hero's Library page. It SHALL also show the hero's alliance (Imperial, Chaos or Xenos) and the countdown, with an "Upcoming" or "Past" badge when the event isn't running; the event's dates SHALL show only in the event switcher. An id that does not resolve to a unit SHALL show the raw id as the name, with no link, no icon and no alliance. Any mission text that needs the alliance SHALL then fall back to the generic wording "your alliance's units".

#### Scenario: Zapspitta

- **GIVEN** `featuredCharacterId` is Zapspitta's unit id
- **THEN** the header shows Zapspitta's icon, "Zapspitta" linking to the Library, and "Xenos"

#### Scenario: Unresolved hero id

- **GIVEN** `featuredCharacterId` is "unknown-hero" and no unit has that id
- **THEN** the header shows "unknown-hero" without an icon, and mission 2 reads "Defeat 10 enemies with your alliance's units"

### Requirement: The HRE tab switches between Hero Release Event instances

The HRE tab SHALL offer an event switcher in its title row listing every Hero Release Event instance in the game-events calendar (deduplicated by occurrence key), grouped as Running, Upcoming (ascending by start) and Past (newest first), the same control as the HSE tab's switcher. Each option SHALL show the featured hero's icon (the event icon when the hero does not resolve), the hero's localized name and the event's start and end dates in the player's locale. Previous and Next buttons SHALL step to the instance with the closest earlier or later start and SHALL be disabled at either end.

With no instance selected the tab SHALL show the default instance (the running one, else the next upcoming one, per "The HRE tab shows the running or next Hero Release Event"). The selection SHALL be held in the HRE tab's `event` URL search parameter, keyed by the occurrence id or `definitionId@startUtc`; it SHALL survive a reload, selecting the default SHALL remove the parameter, and a key that no longer resolves SHALL fall back to the default and be removed from the URL. A key SHALL only be judged once the calendar has synced.

A selected upcoming instance SHALL render as the preview does. A past instance SHALL show its header labelled "Past" without a countdown, and SHALL NOT show the tracker, the raids section, the teams, the tokens card or the pace. An instance that started before game update 1.45 (2026-12-15T00:00:00Z) SHALL show, when the catalog serves no missions of its own format, only its header and a note that it ran in the old format, without any numbers.

#### Scenario: Step back to a past event

- **GIVEN** Zapspitta's HRE is running and an earlier HRE ended on 4 October 2026
- **WHEN** the player presses Previous
- **THEN** the URL holds `?event=<that occurrence>` and the tab shows the earlier event labelled "Past" with the old-format note, and no numbers, raids, tracker or pace

#### Scenario: Back to the default

- **WHEN** the player then presses Next
- **THEN** the `event` parameter is removed and the running event shows again

#### Scenario: Stale key

- **GIVEN** the URL holds `?event=gone`
- **THEN** the tab shows the default event and removes the parameter

### Requirement: The HRE tab reports how it is used

The tab SHALL report these analytics events, without progress values, points or exact ranks:

- `hre_tab_viewed` once per visit and shown event, with the event's state (running, upcoming or past), the current mission of a running event and the layout (payoff, tracker or oldFormat)
- `hre_event_switched` when another event is picked, with its state
- `hre_objective_progress_changed` when "+1", "+10" or "Mark done" is pressed, with the mission, the objective kind and the method; typing is not reported
- `hre_fold_opened` when a suggestion row is tapped to jump to its card (the name predates the rows), with the mission, the objective kind, the suggestion (raids, battles, or a token mode) and whether it is a spare-token team
- `hre_objective_info_opened` when an objective's 'i' opens, with the objective kind
- `hre_location_opened` when a suggested battle's enemies are opened
- `hre_mission_completed` when "Mission complete" is pressed, with the mission
- `hre_payoff_preset_chosen` and `hre_payoff_rank_chosen` when the spend or the rank bracket is picked, with the pick
- `hre_payoff_points_set` when the points field is left with a new value, with whether they are planned or earned, never the points
- `hre_payoff_target_chosen` when a tier becomes the target, with the tier, or null when it is cleared
- `hre_chain_progress_changed` when a chain's missions done change, with the chain, whether it is premium and where (today or progress)
- `hre_crate_opened` when "Mark opened" is pressed
- `hre_offers_opened` when the event's offers are opened in the Library
- `hre_goal_opened` when "Create goal" is pressed, with the goal type it starts on

#### Scenario: Tapping a suggestion row

- **GIVEN** mission 5 is current
- **WHEN** the player taps the Raids row under the campaign wins
- **THEN** `hre_fold_opened` is reported with mission 5, kind `campaignWins`, suggestion `raids` and spare false

#### Scenario: Marking a chain mission done

- **GIVEN** a running 1.45 event
- **WHEN** the player presses "Mark done" on Path of Conquest in Today
- **THEN** `hre_chain_progress_changed` is reported with chain `free_chain_1`, premium false and source `today`
