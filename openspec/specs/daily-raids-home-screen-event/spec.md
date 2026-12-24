## Purpose

Defines the Dailies HSE tab: how the single active (or next upcoming) Home Screen Event is derived from the game events calendar, how raid points per event are computed, and the event-optimised farm list, best locations, previews and empty states. Today and Plan stay event-agnostic.

## Requirements

### Requirement: At most one Home Screen Event is active, derived from the calendar

The system SHALL determine the active Home Screen Event (HSE) from the game-events calendar: the entry whose definition `type` is `HomeScreenEvent` and whose window contains the current instant, compared in UTC with `startUtc` inclusive and `endUtc` exclusive. The player's local timezone SHALL NOT affect whether an event is active. No manual selection SHALL be required. The system assumes at most one HSE is active at a time; if calendar data has several active (stale or erroneous records), it SHALL select an HSE that has a raid-point rule over one that has none, then the one with the latest `startUtc`, then the lowest definition id. Scores of several events SHALL NOT be summed.

#### Scenario: Event inside its window

- **GIVEN** an `hse-machine-hunt` entry from 2026-10-02T08:00:00Z to 2026-10-06T08:00:00Z
- **WHEN** the current time is 2026-10-06T07:59:59Z
- **THEN** Machine Hunt is the active HSE

#### Scenario: Boundary is exclusive at the end

- **WHEN** the current time is exactly 2026-10-06T08:00:00Z
- **THEN** Machine Hunt is not active

#### Scenario: Timezone independence

- **GIVEN** a device in UTC-10 whose local time is 2026-10-01 22:00 (2026-10-02T08:00Z)
- **THEN** the event starting 2026-10-02T08:00:00Z is active

#### Scenario: Overlap of two rule-bearing events

- **GIVEN** Warp Surge (starting 2026-08-09) and Machine Hunt (starting 2026-08-11), both with rules, are active on 2026-08-12
- **THEN** the later-starting event is the active HSE and only it is used

#### Scenario: Rule-bearing beats non-rule on overlap

- **GIVEN** Warp Surge (has a rule, starts 2026-08-09) and Arsenal of War (no rule, starting the same day or later) are both active (stale 2026-08-09 data)
- **THEN** Warp Surge is the active HSE

#### Scenario: No HSE running

- **WHEN** no HSE entry's window contains now
- **THEN** there is no active HSE; the next upcoming HSE, if any, is known and is what the HSE tab previews (see "The HSE tab previews the next event")

### Requirement: Raid points per HSE follow the served scoring

An HSE occurrence's raid-point rule SHALL be read from its definition's served `config.hse` (the `event-definitions` dataset), in the variant its parameters resolve to: the `KillUnits` trackers with no `player` filter whose `gameModes` pass at least one campaign mode (`Campaign`, `MirrorCampaign`, `EliteCampaign`, `MirrorEliteCampaign`, `CampaignEvent`). The client SHALL NOT keep its own table of rules, points or exclusions. A battle plays `CampaignEvent` when it belongs to an event campaign (or is `Extremis`), else `Campaign`, `MirrorCampaign`, `EliteCampaign` or `MirrorEliteCampaign` for the types `Standard`, `Mirror`, `Elite` and `EliteMirror`. For a campaign battle, the points per raid SHALL be, over every tracker whose `gameModes` pass the battle's mode, the tracker's `points` times the count of enemies its `enemy` filter matches (`tags` against the npc's traits and alliance, `factionIds` against its faction, `unitIds` against its id). With today's served data that is 3 per matching enemy, 5 on `Elite` and `EliteMirror` nodes, and never for `Summon` or `Steppable` enemies: Warp Surge - alliance Chaos; Machine Hunt - trait `Mechanical`; Training Rush - every enemy; Purge Order - faction `Tyranids`. The per-energy score is points per raid divided by the battle's `energyCost`. An HSE with no such tracker or no `config.hse` (for example Faction Boost, Squig Smash, Arsenal of War, the 11th-edition weeks, trait boosts, Against the Tide) has no raid-point rule and no raid points. An enemy id that cannot be resolved counts as zero.

#### Scenario: Elite Machine Hunt node

- **GIVEN** an Elite battle with 4 Mechanical enemies and energy cost 10
- **THEN** its Machine Hunt score is (4 x 5) / 10 = 2 per energy

#### Scenario: Summons and steppables excluded

- **GIVEN** a Standard battle with 3 Mechanical enemies, one of them with the trait Summon, cost 6
- **THEN** its score is (2 x 3) / 6 = 1

#### Scenario: Purge Order

- **GIVEN** a Standard battle with 5 Tyranid enemies and energy cost 5
- **THEN** its Purge Order score is (5 x 3) / 5 = 3

#### Scenario: Event with no raid points

- **GIVEN** Faction Boost is the active HSE
- **THEN** no battle has an HSE score and no event-point sections are shown

### Requirement: Event points affect only the HSE tab's farm list

Event points SHALL NOT change Today, Bonus Raids, the Home raids widget or the Raids Plan in any way: they SHALL NOT change which resources a goal needs, which node is scheduled, the order of raids or the day's energy spend there. On the HSE tab only, the farm list (next requirement) SHALL choose point-earning locations even when a cheaper location without points exists for the same material, and SHALL say so in the UI; it SHALL still never change which resources a goal needs and SHALL never schedule more energy than the player has left today.

#### Scenario: Today unchanged by an active event

- **GIVEN** Machine Hunt is active
- **THEN** Today's schedule equals the schedule with no active event

#### Scenario: The farm list may cost more energy per item than Today

- **GIVEN** the cheapest node for a needed material earns no event points and a pricier node for the same material does
- **THEN** the farm list contains the pricier point-earning node, Today keeps the cheaper node, and the farm list carries the note that it spends energy on point-earning nodes even when a cheaper non-point node exists

### Requirement: The farm list covers the whole schedule and is filled to the energy budget

The HSE tab's main list, titled "Farm list for event points", SHALL be computed over the whole schedule, not from Today's picks. The scope SHALL be the Active goals of the Dailies project selected in the raid list controls (see "The HSE tab has raid list controls"), or every Active goal without one, in global priority order (Paused goals do not plan; a goal in several projects counts once), and the need SHALL be each goal's remaining need over all of its stages after the Plan's priority-ordered inventory allocation, summed per resource.

A location SHALL be a candidate only when all of these hold: (1) it earns event points for the active rule (points per raid greater than 0); (2) it is unlocked by the player's campaign progress, has an energy cost above 0 and has attempts left today (the synced attempts left when known, otherwise the node's daily cap, where a cap of 0 means unlimited); (3) it drops a resource that an in-scope goal still needs somewhere in the schedule, where a goal that pins its farm locations is served only by the pinned ones; (4) it passes the persisted Raids Filters, evaluated with the resource it drops.

The energy budget SHALL be the planning-settings daily energy minus the energy the player has really spent today across all campaigns, never below 0. Candidates SHALL be ordered by points per raid divided by energy cost, descending; ties by points per raid descending, then as Today picks between two locations (see `daily-raids-today`): the lower drop efficiency (energy per item over the cheapest passing location for that drop), then the higher expected gold, then the best (lowest) priority among the goals the location serves, then battle id ascending. The list SHALL be filled in that order: each location gets as many raids as the attempts left, the remaining budget and the remaining need allow (the need is reduced by what earlier locations already farm, so two locations dropping the same resource do not farm it past the need); a location that does not fit is skipped and later candidates are still considered. Locations with no raids SHALL NOT be shown. The day total badges SHALL show the sum of row points and the sum of row energy, and the energy total SHALL never exceed the budget.

#### Scenario: Only point-earning, goal-contributing locations

- **GIVEN** five unlocked locations: one with 0 points, one that drops nothing any goal needs, one whose attempts are all used today, and two that qualify
- **THEN** the list shows only the two that qualify

#### Scenario: Whole schedule, not Today's picks

- **GIVEN** a goal needs a material in a later stage that Today's plan does not farm yet, and a point-earning node drops it
- **THEN** that node is a candidate

#### Scenario: Ordering and tie-breaks

- **GIVEN** location A with 12 points at energy 6 (ratio 2) and B with 15 points at energy 10 (ratio 1.5)
- **THEN** A is listed before B; with equal ratio the location with more points per raid is first, then the one cheaper per item, then the one with more expected gold, then the better goal priority, then the lower battle id

#### Scenario: Gold breaks a tie on points

- **GIVEN** Octarius Mirror Elite 15 and 39 both cost 10 energy, drop the same upgrade at the same rate and earn 60 points per raid, and Battle 39 pays more gold
- **WHEN** the farm list is computed
- **THEN** Battle 39 is listed first and gets its raids, and Battle 15 only gets the raids still needed

#### Scenario: Filled until the budget is used

- **GIVEN** 100 energy left today and locations costing 30 each ordered by ratio
- **THEN** the first three get raids (90 energy), the energy badge shows 90, and the total never exceeds 100

#### Scenario: Skipped location does not stop the fill

- **GIVEN** 20 energy left, the best-ratio location costs 30 and the next costs 10
- **THEN** the 30-energy location is skipped and the 10-energy one is listed

#### Scenario: Spent energy and used attempts reduce the list

- **GIVEN** daily energy 240, 90 energy really spent today, and 2 of a node's 3 attempts used
- **THEN** the budget is 150 and that node gets at most 1 raid

#### Scenario: Raids capped by need

- **GIVEN** a node would drop the needed material at 1 per raid and 3 are still needed
- **THEN** it is given 3 raids at most, even with budget left

#### Scenario: Changing daily energy changes the list

- **WHEN** the player changes the daily energy in the Planning Settings opened from the HSE tab
- **THEN** the budget and the farm list change accordingly

#### Scenario: Filter-then-pick

- **GIVEN** a Raids Filter excludes the highest-ratio location
- **THEN** it is not a candidate and the list is filled from the remaining passing locations; no material is reported as filtered out

#### Scenario: A selected project narrows the farm list

- **GIVEN** the project "Necrons" is selected in the raid list controls (or on Today)
- **THEN** the farm list serves only that project's Active goals, and the top-10 lists are unchanged

### Requirement: The HSE tab shows the farm list and the best locations

When a rule-bearing HSE is active (or previewed, see "The HSE tab previews the next event"), the HSE tab SHALL show the event's name, remaining time and text that it earns points from campaign raiding; then (a) the farm list per the requirements above; then (b) a separate goal-independent list of the top 10 locations overall by event points per energy, and (c) while a campaign event is active (`live-progress.activeCampaignEventId` is set) a second list of the top 10 by the same ranking limited to battles of that active event campaign. Event-campaign battles (including Extremis) SHALL enter (a), (b) and (c) only while their campaign is the active campaign event and the player has reached them (the existing `availableCampaignBattles` eligibility); (c) SHALL NOT be shown without an active campaign event. A location in (b) or (c) SHALL be unlocked by the player's campaign progress, SHALL NOT have been raided today (no attempt used today) and SHALL pass the persisted Raids Filters (`daily-raids-filters`, evaluated without a material). Ties order by higher points per raid, then lower energy cost. Locations scoring zero SHALL NOT appear. Each row of (b) and (c) SHALL also show the node's reward when it has a non-gold drop: the drop icon from the catalog node-to-drop index with a tooltip/accessible label naming the resource (the unit shard icon for shard drops), and nothing extra when it has none. Each list has at most 10 entries and fewer when fewer qualify; an event battle MAY appear in both (b) and (c).

#### Scenario: Top-10 row shows the node reward

- **GIVEN** a top-10 node whose drop is an upgrade material, another whose drop is a unit shard, and a third with only gold
- **THEN** the first shows the material icon with its label, the second the unit shard icon, the third nothing extra

#### Scenario: Top 10 excludes locked and raided locations

- **GIVEN** the highest-scoring location is not unlocked and the second-highest was raided today
- **THEN** neither appears in the top 10, and the list holds the next best qualifying locations, at most 10

#### Scenario: Top 10 honors the Raids Filters

- **GIVEN** a Raids Filter excludes the highest-scoring location
- **THEN** it does not appear in either top 10 and the lists hold the next best passing locations

#### Scenario: Top 10 ignores goals and the energy budget

- **GIVEN** the best-scoring location drops nothing any goal needs
- **THEN** it still appears in the top 10 and is absent from the farm list

#### Scenario: Event-campaign top 10 while an event is active

- **GIVEN** `activeCampaignEventId` is set and the player has reached nodes of that event campaign
- **THEN** the event-campaign list shows only that campaign's battles, ranked as specified, and the overall list may also contain them

#### Scenario: No campaign event active

- **GIVEN** no `activeCampaignEventId`
- **THEN** no event-campaign battle appears anywhere and the event-campaign list is not shown

#### Scenario: Filter excludes every location

- **GIVEN** a Raids Filter that no eligible location passes
- **THEN** each shown top-10 list shows a message that no location matches the Raids Filters, with a Clear filters action

#### Scenario: Fewer than 10 qualify

- **GIVEN** only 4 unlocked, un-raided locations have a score above zero
- **THEN** 4 locations are listed

### Requirement: The HSE tab handles states with no usable event

The HSE tab SHALL always be reachable. It SHALL render the selected instance (see "The HSE tab switches between Home Screen Event instances") as follows. Every instance with scoring data SHALL show its event details (`hse-event-details`) and, when running or upcoming and personal, its points projection (`hse-points-projection`). An upcoming instance SHALL show the event's name, its start date and a "starts in ..." countdown (and, when that event has a raid-point rule, the preview of "The HSE tab previews the next event"). A running instance without a raid-point rule SHALL show the event name and remaining time, its details and projection, without the farm list or any top-10 list. The status line SHALL lead with the shown instance's game medallion (generic HSE icon only when no instance is shown). A past instance SHALL show the event name and "Ended on" with its end date and its details, and SHALL NOT show the projection, the farm list, any top-10 list, or the preview banner. With no running, upcoming or past instance it SHALL say no event is scheduled; with only past instances and no selection it SHALL say no event is scheduled and keep the switcher available. While the calendar loads it SHALL show a loading state; on a calendar read failure it SHALL show an inline message that event data could not be loaded and SHALL NOT block the page.

#### Scenario: No event, next one known without a rule

- **GIVEN** no HSE is active and Psyker Boost (no raid-point rule) starts in 43 hours
- **THEN** the tab shows "Psyker Boost", its start date, the countdown, its details and its projection, and no farm list, top-10 lists or preview banner

#### Scenario: Nothing scheduled

- **GIVEN** no HSE instance in the calendar
- **THEN** the tab says no event is scheduled and the switcher has no options

#### Scenario: Only past instances

- **GIVEN** no running or upcoming HSE and past instances exist
- **THEN** the tab says no event is scheduled and the switcher lists the past instances

#### Scenario: Past event with a rule

- **GIVEN** the player selects Machine Hunt of 2026-10-02 to 2026-10-06
- **THEN** the tab shows "Machine Hunt", "Ended on" 6 October 2026 and its details, and no projection, farm list or top-10 lists

#### Scenario: Active event without raid points

- **GIVEN** Psyker Boost is active with 2 days left
- **THEN** the tab shows its name, remaining time, details and projection, and no raid lists

#### Scenario: Calendar read fails

- **THEN** the HSE tab shows an inline error and the rest of Dailies is unaffected

### Requirement: HSE tab layout and localization

The tab SHALL order its sections as: status line, event details, points projection, then (for a rule-bearing event) the raid lists. On desktop (at or above 768px) the event details and the projection SHALL sit side by side above the raid lists, and the farm list SHALL sit beside a column holding the overall top-10 list and, when shown, the event-campaign top-10 list below it; on mobile every section SHALL stack in the order above, with the raid lists in the order farm list, overall top 10, event-campaign top 10. The tab label SHALL be the community abbreviation "HSE" in en, de, es and fr (the game's and players' term, not a translated acronym), with a localized description that spells it out, and all HSE-tab strings, description templates and the event names for every definition id SHALL exist in all four locales.

#### Scenario: Mobile layout

- **WHEN** the viewport is below 768px and a rule-bearing HSE is active
- **THEN** the details, projection, farm list, overall top 10 and event-campaign top 10 stack in that order

#### Scenario: Desktop layout

- **WHEN** the viewport is at or above 768px and Warp Surge is active
- **THEN** details and projection share a row above the farm list and the top-10 column

#### Scenario: Locale coverage

- **WHEN** translation-coverage tests run
- **THEN** every new key exists in en, de, es and fr

### Requirement: The farm list shows its locations, goals and totals

Each row of the farm list SHALL show the location (its battle under its campaign's header), expected event points (points per raid times the raids planned there), the goals it serves as round unit/character icons (the icon component Today and Raids use for goal units; one per distinct goal, in goal-priority order; for a shard goal the unit, for an upgrade goal the goal's unit) and the drop icon of the needed resource it drops. At most 4 goal icons SHALL be visible; additional goals SHALL collapse into a "+N" indicator, and the icon group SHALL have an accessible name and tooltip listing all serving goals including those hidden by the overflow. Rows SHALL NOT show their raid count or energy, which only add noise; the list header SHALL show total points and total energy badges and a note that the list spends energy on point-earning nodes even when a cheaper non-point node exists, so it can cost more energy per item than Today.

#### Scenario: Few goals

- **GIVEN** a row served by two goals
- **THEN** two unit icons are shown, with an accessible name naming both goals

#### Scenario: Overflow

- **GIVEN** a row served by six goals
- **THEN** four icons and "+2" are shown, and the accessible name/tooltip lists all six goals

#### Scenario: Totals

- **GIVEN** shown rows of 36 points / 30 energy and 12 points / 20 energy
- **THEN** the badges show 48 points and 50 energy

### Requirement: The farm list handles empty cases

When the farm list has no rows it SHALL say why: no active goals in scope; no energy budget (the daily energy is 0 or all of it is spent, also when less energy is left than any candidate costs); nothing contributes (no point-earning, unlocked location with attempts left drops a resource the goals need), with a pointer to the top-10 lists below; or, when Raids Filters are active and candidates exist without them, that no location matches the Raids Filters, with a Clear filters action. The status line and both top-10 lists SHALL still render in every case.

#### Scenario: No active goals

- **GIVEN** there is no Active goal
- **THEN** the farm list says there are no active goals

#### Scenario: No energy

- **GIVEN** the planning-settings daily energy is fully spent today
- **THEN** the farm list says there is no energy left

#### Scenario: Nothing contributes

- **GIVEN** no point-earning location drops a resource the goals need
- **THEN** the farm list says so and points to the best locations below

#### Scenario: Filtered empty

- **GIVEN** a Raids Filter leaves no candidate that would exist without it
- **THEN** the farm list says no location matches the Raids Filters and offers Clear filters

### Requirement: Farm rows show the item's stock against its total target

Beside the drop icon of each farm row the list SHALL show "X/Y": X is the number of the dropped item the player holds (an upgrade material's inventory count, uncapped; for a shard drop the unit's shard count) and Y is the item's total target over the active goals in scope (the sum of the goals' targets for an upgrade material; for a shard drop the highest shard target of the goals on that unit, since shard targets are absolute). The figure SHALL come from the same have/need data as Today and Raids, aggregated over the same goal scope as the list, SHALL use tabular numerals, SHALL NOT break inside itself on a narrow screen, and SHALL carry an accessible name stating the held and target counts. A row whose drop has no goal target SHALL show nothing extra.

#### Scenario: Upgrade material across goals

- **GIVEN** two goals in scope target 100 and 40 of a material and the player holds 55
- **THEN** the row shows "55/140"

#### Scenario: Shard drop

- **GIVEN** two goals on one unit target 50 and 80 shards and the player holds 20
- **THEN** the row shows "20/80"

#### Scenario: Held above the target

- **GIVEN** the player holds 120 of a material whose total target is 10
- **THEN** the row shows "120/10"

#### Scenario: No goal target

- **GIVEN** a row whose drop no goal in scope targets
- **THEN** no stock figure is shown

### Requirement: The HSE tab previews the next event

When the shown instance is upcoming and has a raid-point rule, whether it is the default (no event running) or one the player selected, the HSE tab SHALL show the farm list and the top-10 lists computed with that event's rule, SHALL label them as a preview (the event's name, that it is not live, when it starts, and that the lists use the energy left today), and SHALL keep the status line's countdown. A preview SHALL NOT be shown for an upcoming event without a rule, nor when nothing is scheduled; those keep their existing states. The energy budget SHALL keep its meaning (planning-settings daily energy minus energy really spent today).

#### Scenario: Preview of the next event

- **GIVEN** no HSE is running and Warp Surge starts in 30 hours
- **THEN** the tab shows the status line countdown for Warp Surge, a banner saying it is a preview and not live, the farm list and both top-10 lists computed for Warp Surge's rule

#### Scenario: Preview of a later event while one runs

- **GIVEN** Machine Hunt is running and the player selects Warp Surge of 2026-11-05
- **THEN** the lists are computed for Warp Surge with the preview banner, and returning to the default shows Machine Hunt's live lists

#### Scenario: Live event wins by default

- **GIVEN** Machine Hunt is running, Warp Surge is upcoming and nothing is selected
- **THEN** the lists are computed for Machine Hunt and no preview banner is shown

#### Scenario: Next event without a rule

- **GIVEN** no HSE is running, nothing is selected and the next one is Faction Boost, followed later by Warp Surge
- **THEN** no lists or preview are shown, only the countdown for Faction Boost; selecting Warp Surge shows its preview

### Requirement: The HSE tab switches between Home Screen Event instances

The HSE tab SHALL offer an event switcher listing every Home Screen Event instance in the game-events calendar (authored occurrences and projected placeholders, deduplicated), grouped as Running (window contains now), Upcoming (starts after now, ascending by start) and Past (ended, newest first). Each option SHALL show the event's game medallion (the same `EventIcon` as Home), the localized event name and its start and end dates in the player's locale and timezone, and, for an event with a target parameter (Faction Boost), the localized target. Previous and Next buttons SHALL step to the instance with the closest earlier or later start (ties by definition id) and SHALL be disabled at either end of the list.

With no instance selected the tab SHALL show the default instance: the running HSE chosen by the existing overlap rule, else the next upcoming HSE, else the "no event is scheduled" state. The selection SHALL be held in the URL search parameter `event` of the HSE tab, keyed by the occurrence id or, for a projected placeholder, by definition id and start; it SHALL survive a reload, SHALL NOT be shared with other Dailies tabs, and a key that no longer resolves SHALL fall back to the default and be removed from the URL. A key SHALL only be judged against a calendar that has synced at least once: until then the tab SHALL stay loading and keep the parameter. Selecting the default instance SHALL remove the parameter. A pinned selection SHALL stay selected when its event starts or ends; only its status changes.

#### Scenario: Default is the running event

- **GIVEN** Psyker Boost runs 2026-10-19T08:00Z to 2026-10-23T08:00Z and it is 2026-10-20T12:00Z
- **WHEN** the player opens Dailies > HSE without a selection
- **THEN** the switcher shows Psyker Boost and the tab shows it as running

#### Scenario: Default is the next event when none runs

- **GIVEN** it is 2026-10-17T12:48Z, Against the Tide ended 2026-10-17T08:00Z and Psyker Boost starts 2026-10-19T08:00Z
- **THEN** the switcher shows Psyker Boost and the tab shows its countdown

#### Scenario: Step to the event after next

- **GIVEN** Psyker Boost (starts 2026-10-19) is shown, and Faction Focus (`hse-faction-focus`) and Operation Imperator (`hse-global-operation-imperator`) both start 2026-10-26T08:00Z
- **WHEN** the player presses Next
- **THEN** Faction Focus is shown (same start, lower definition id), and pressing Next again shows Operation Imperator

#### Scenario: Overlapping running events are both reachable

- **GIVEN** Operation Imperator and Faction Focus both run on 2026-10-27
- **THEN** both are listed under Running and either can be selected

#### Scenario: Look back at a past event

- **WHEN** the player selects Against the Tide (2026-10-10 to 2026-10-17) under Past
- **THEN** the URL carries its key, and a reload shows the same instance

#### Scenario: Stale key

- **GIVEN** the URL carries an `event` key that is not in the calendar
- **THEN** the default instance is shown and the parameter is removed

#### Scenario: Shared link on a fresh device

- **GIVEN** a player opens a shared HSE link with an `event` key on a device whose calendar has not synced yet
- **THEN** the tab shows its loading state and keeps the parameter until the calendar has synced, then shows that instance

#### Scenario: Other tabs are unaffected

- **GIVEN** a past instance is selected on HSE
- **WHEN** the player opens Today and returns to HSE from the tab bar
- **THEN** HSE shows the default instance

#### Scenario: On desktop

- **WHEN** the viewport is at or above 768px
- **THEN** the switcher with its Previous and Next buttons sits on the title row

#### Scenario: On mobile

- **WHEN** the viewport is below 768px
- **THEN** the switcher takes its own full-width row below the title, with the Previous and Next buttons at its ends

### Requirement: The HSE tab has an onboarding tour

The HSE tab SHALL register a Joyride tour with desktop and mobile steps covering the event switcher, the status line and, when shown, the farm list and top-10 lists, with step copy in en, de, es and fr.

#### Scenario: Tour covers the switcher

- **WHEN** the player starts the tour on the HSE tab
- **THEN** a step highlights the event switcher and explains that other upcoming and past events can be opened

### Requirement: The HSE lists' rows are grouped by campaign

The farm list and the "Ignore goals" list SHALL show each run of consecutive rows in one campaign (with its difficulty, so Indomitus Elite and Indomitus Mirror Elite differ) under one header with the campaign icon and the campaign's name, mirror qualifier and difficulty word ("Indomitus Mirror Elite"); each row SHALL name just its battle ("Battle 7", with a challenge node's "B" suffix) ahead of its badges, goals and drop. A campaign with a single row in a group SHALL show no header: that row SHALL instead name the location in full ("Saim-Hann Elite 33") after the campaign icon, on one line. Grouping SHALL NOT reorder the list: a later row of a campaign that already had a group earlier starts a new group. Paging counts rows, not groups. Neither list's rows show a raid count or energy, and each row's battle name opens the battle and its enemies, as on the Raids tab. A battle the catalog cannot name is a group of its own with no header, showing its raw id.

#### Scenario: Consecutive rows of one campaign share a header

- **GIVEN** the list's rows, in its order, are Octarius Mirror Elite 26, Indomitus Mirror Elite 7, Indomitus Mirror Elite 38, Octarius Mirror Elite 15, 21 and 39
- **WHEN** the list renders
- **THEN** it shows an "Octarius Mirror Elite" group with Battle 26, an "Indomitus Mirror Elite" group with Battle 7 and Battle 38, then an "Octarius Mirror Elite" group with Battle 15, 21 and 39, each row keeping its own badges and drop

### Requirement: The HSE tab has raid list controls

When the raid lists are shown, the HSE tab SHALL show, above them and not in the title row, the Dailies project selector (with "All projects") and the Raids Filters action. The project selection SHALL be the shared, remembered one (see `goals-navigation`), the same on Today and the HRE tab. The farm list SHALL follow the selected project; the top-10 lists SHALL stay goal-independent. Both lists SHALL follow the Raids Filters. The tab SHALL NOT show the Planning Settings action.

#### Scenario: Controls above the raid lists

- **GIVEN** a rule-bearing HSE is running
- **THEN** the project selector and Raids Filters show above the farm list and the top-10 lists, and no Planning Settings action is shown

#### Scenario: Project shared across Dailies tabs

- **GIVEN** a project is picked on the HSE tab
- **WHEN** the player opens Today
- **THEN** Today shows the same project selected

### Requirement: A lone HSE row's badges never cover its name

When a row that names its location in full (alone in its campaign group) does not fit its name and its goals, points and drop on one line, the goals, points and drop SHALL wrap onto the next line under the name and SHALL NOT be drawn over it. A row that fits SHALL stay on one line.

#### Scenario: A lone row's badges wrap under its name on a phone

- **GIVEN** a phone-width HSE farm list whose row for Fall of Cadia Mirror Elite 39 is alone in its group and feeds three goals
- **WHEN** the list renders
- **THEN** the row shows the campaign icon and "Fall of Cadia Mirror Elite 39" on its first line and the goal portraits, points and drop on the next, with nothing drawn over the name

#### Scenario: A lone row that fits stays on one line

- **GIVEN** a desktop-width HSE farm list with the same lone row
- **WHEN** the list renders
- **THEN** the name, goal portraits, points and drop share one line

### Requirement: HSE rows show points per raid and per energy

Each row of the farm list and of the "Ignore goals" list SHALL show, beside its total points, the points per raid and the points per energy (points per raid divided by the battle's energy cost, at most two decimals), in either sort. They say what the total is made of, so rows still show no raid count or energy. On a phone they SHALL take a line of their own under the row, with the energy per item when the list shows it.

#### Scenario: Points per raid and per energy

- **GIVEN** a location that earns 20 points per raid, costs 6 energy and is planned for 3 raids
- **WHEN** the farm list renders, in either sort
- **THEN** its row shows 60 points, 20 points per raid and 3.33 points per energy (20 / 6), and no raid count or energy

#### Scenario: Rates on a phone

- **WHEN** the farm list or the "Ignore goals" list renders at a phone width
- **THEN** each row's points per raid and per energy are on a line under its total points and drop
