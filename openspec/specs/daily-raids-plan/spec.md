# daily-raids-plan Specification

## Purpose

Shows a player the forward-looking, day-by-day continuation of the same schedule Today produces — V1's "Daily Raids" section, ported read-only — so they can see how long their active goals will take to farm out and what each upcoming day looks like, without needing to return to Today every day.

## Requirements

### Requirement: Raids Plan includes Today

Raids Plan SHALL compute its schedule from the same Active goals (account-wide, or the selected project's) in canonical global priority order (pooled while the raid order is Combined, see "Schedule follows the raid settings") and the same engine run as Today. It SHALL render the complete sequence beginning with Day 1 labeled "Today", followed by Day 2 onward.

#### Scenario: Day columns start with Today

- **GIVEN** an account-wide in-scope farmable schedule
- **WHEN** Raids Plan loads
- **THEN** its first day is Today and matches the Today tab's schedule

#### Scenario: Everything resolves within Day 1

- **GIVEN** all in-scope farmable need resolves within Day 1
- **WHEN** Raids Plan loads
- **THEN** it still renders Today as the complete one-day plan

### Requirement: Raids Plan's per-day summary stats

Each day card header SHALL show: the day title ("Today" for Day 1, "Day N" otherwise); that day's calendar date, localized, where Day 1 is today's date and Day N is N - 1 days later; that day's total energy spent out of `planningSettings.dailyEnergy`, and that day's total raid-attempt count (the sum of raids performed across every node and goal that day), each as a compact icon pill; a daily-energy fill bar; and the portraits of the distinct units whose goals have actionable cells that day, in goal-priority order.

#### Scenario: A day's energy total reflects only that day's spend

- **GIVEN** Day N's schedule spends less than the full daily energy budget (all in-scope needs for that day are covered early)
- **WHEN** Raids Plan loads
- **THEN** that day's energy pill shows its actual energy spent out of the budget, not the full budget

#### Scenario: A day's raid-attempt count sums every goal's raids that day

- **GIVEN** two different goals each perform raids on Day N
- **WHEN** Raids Plan loads
- **THEN** that day's raid-attempt pill shows the combined total across both goals, not just one

#### Scenario: Energy bar fill and color

- **GIVEN** `planningSettings.dailyEnergy` is 738 and Day 2 spends 700 energy, Day 3 spends 500
- **WHEN** Raids Plan loads
- **THEN** Day 2's bar is filled 700 / 738 = 94.9% and shown in the "not full" (warning) color, because it is below the 95% threshold ported from V1
- **AND** Day 3's bar is filled 500 / 738 = 67.8% in the warning color
- **AND** a day spending 738 (100%) or more is capped at 100% fill and shown in the success color

#### Scenario: Calendar date per day

- **GIVEN** today is 30 September 2026
- **WHEN** Raids Plan loads
- **THEN** Today shows 30 September, Day 2 shows 1 October, and Day 3 shows 2 October, formatted for the active language

#### Scenario: Day unit row excludes units with only raided cells

- **GIVEN** on Day 1 every cell for unit A is in the Raided section and unit B has an actionable cell
- **WHEN** Raids Plan renders Day 1
- **THEN** the day's unit row shows unit B and not unit A

### Requirement: Raids Plan's whole-plan summary

Above the day columns, Raids Plan SHALL show: the total number of days until every in-scope goal's farmable need is fully met (counted from Today/Day 1), the total energy that will be spent across the whole plan, the total raid-attempt count across the whole plan, the number of days with more than 60 unused energy that day (a day where `planningSettings.dailyEnergy` minus that day's energy spent exceeds 60 — ported from V1's threshold, not redesigned), and the plan's completion date.

#### Scenario: Whole-plan totals include the rendered Today column

- **GIVEN** a project whose plan takes 5 days total
- **WHEN** Raids Plan loads
- **THEN** the total-days, total-energy, and total-raid-attempt summary stats reflect all 5 rendered days from Today through Day 5

#### Scenario: Days-with-unused-energy counts only days over the threshold

- **GIVEN** a plan where some days spend the full daily energy budget and others leave more than 60 energy unused
- **WHEN** Raids Plan loads
- **THEN** the "days unused" count includes only the days exceeding that 60-energy threshold, not every day with any leftover energy at all

#### Scenario: Completion date matches the plan's last day

- **GIVEN** a plan that takes N days total
- **WHEN** Raids Plan loads
- **THEN** the displayed completion date is N - 1 days after today's date, so a one-day plan completes Today

#### Scenario: Completion date ignores shop-only Unlock goals

- **GIVEN** an in-scope Unlock goal for a character no campaign node drops shards for (a shop-only unit such as Kharn or Ragnar) is blocked, and every other in-scope goal can complete
- **WHEN** Raids Plan loads
- **THEN** the completion date is the plan's last day, as if that goal were not in scope, and a note under the summary names each such goal's unit and says the date ignores it
- **AND** that goal is still listed among the plan's blockers
- **AND** when every in-scope goal is such a goal, no completion date is shown

### Requirement: Raids Plan shares Today's campaign eligibility and location presentation

Every Raids Plan day SHALL use the same filtered battle catalog as Today, including only the currently active campaign event when one exists. Raids Plan SHALL NOT render inline location chips; each scheduled node SHALL instead be listed in its material cell's tooltip using the same localized campaign name and node label as Today.

#### Scenario: Plan contains an event campaign location

- **GIVEN** live progress identifies one active campaign event
- **WHEN** Raids Plan calculates and renders its day schedules
- **THEN** only that event campaign can contribute event locations, and a cell scheduled on an event node lists it in its material details with the localized campaign name, node number, and raid count used by Today

### Requirement: Raids Plan uses an icon-led horizontal day strip

Raids Plan SHALL use the same unit portraits, resource art, and energy/raid-attempt icon language as Today. Its day columns SHALL be presented as a single horizontal strip of fixed-width day cards (V1's Daily Raids day strip) on both desktop and mobile, scrolled horizontally rather than wrapped into rows.

#### Scenario: Desktop plan renders a horizontal day strip

- **WHEN** Raids Plan is viewed at or above the 768px desktop breakpoint
- **THEN** the whole-plan summary expands across the available content width
- **AND** the day cards render side by side in one horizontally scrollable row, each between a readable minimum and a comfortable maximum width, without wrapping onto a second row

#### Scenario: Mobile plan uses the same horizontal strip

- **WHEN** Raids Plan is viewed below the 768px mobile breakpoint
- **THEN** the day cards render in the same single horizontally scrollable row, each card sized to fit within the viewport width with the next card's edge visible as a scroll affordance
- **AND** the whole-plan summary keeps all its labels and totals

#### Scenario: Strip can be scrolled by dragging or native scrolling

- **GIVEN** the day strip is wider than its container
- **WHEN** the user drags it with a mouse, swipes it by touch, or uses a scrollbar, trackpad, or keyboard scrolling
- **THEN** the strip scrolls horizontally, and a drag that moves the strip does not activate the control under the pointer

### Requirement: Raids Plan's per-day material schedule

Each rendered day card SHALL show that day's own raid-attempt schedule, computed by the same shared engine (priority-ordered shared inventory carried forward from prior days, per-battle daily-attempt caps shared across every goal that day, the same `planningSettings.dailyEnergy` budget) with no change to the engine's goal-priority farm order. The schedule SHALL be presented material-first: one cell per material scheduled that day, merging every goal's entries for that material into one cell, in a grid of three cells per row.

Assumption: the engine allocates shared inventory to goals in priority order, so per-goal owned amounts for one material never double-count the same held item.

#### Scenario: A material needed by two goals on the same day is one cell

- **GIVEN** Day N schedules raids for Purity Seal (`upgArmC001`) toward both a Marneus Calgar Stone I → Stone II goal (priority 1) and a Chief Librarian Tigurius Stone I → Stone II goal (priority 2)
- **WHEN** Raids Plan renders Day N
- **THEN** Day N shows exactly one Purity Seal cell, and that cell shows both units' portraits

#### Scenario: Merged cell progress sums each goal's allocation

- **GIVEN** the same two goals each need 1 Purity Seal and the player holds 1 Purity Seal at the start of Day N
- **WHEN** Raids Plan renders Day N
- **THEN** the engine allocates the held Purity Seal to Calgar (priority 1): Calgar owned 1 / target 1, Tigurius owned 0 / target 1
- **AND** the merged cell's badge reads owned (1 + 0 = 1) / target (1 + 1 = 2), i.e. `1/2`, in item count units anchored at the start of Day N

#### Scenario: Cell order follows goal priority

- **GIVEN** Day N schedules materials for goals of different priorities
- **WHEN** Raids Plan renders Day N
- **THEN** actionable cells are ordered by the highest-priority goal each material serves, then by the existing per-goal resource order, and a material first appears where its highest-priority goal would place it

#### Scenario: A later day's inventory reflects earlier days' consumption

- **GIVEN** an upgrade needed on Day 3 was already partially consumed from shared inventory by Day 1 and Day 2's higher-priority goals
- **WHEN** Raids Plan loads
- **THEN** Day 3's cell for that upgrade reflects only what's left after Day 1 and Day 2, not the original combined need

### Requirement: Raids Plan pages days 3-at-a-time from the strip end

Raids Plan SHALL initially render only the first 3 day cards (Today, Day 2, Day 3), with a "Show all days" control that reveals the remaining days when more exist. This control SHALL render at the end of the day strip, after the last visible day card, on both desktop and mobile.

#### Scenario: More than 3 days truncates with a Show all control

- **GIVEN** the plan takes more than 3 days total
- **WHEN** Raids Plan loads
- **THEN** only Today, Day 2, and Day 3 are shown, followed at the end of the strip by a "Show all days" control, and later days are not rendered until it is activated

#### Scenario: Show all days reveals the rest

- **GIVEN** Raids Plan is showing its truncated view with a "Show all days" control
- **WHEN** the user activates it
- **THEN** every remaining day card is revealed in order and the control is no longer shown

#### Scenario: 3 or fewer total days needs no truncation

- **GIVEN** the plan takes 3 days or fewer total
- **WHEN** Raids Plan loads
- **THEN** all day cards are shown and no "Show all days" control is displayed

### Requirement: Separating raided materials preserves plan presentation and calculations

The Raided split SHALL change only where cells are displayed. Cells in both sections SHALL use the same material-cell presentation and keep their relative order within each section. Day and whole-plan summaries SHALL continue to describe the original calculated plan. The split SHALL NOT recalculate the plan, choose replacement nodes, or change energy totals, duration, or other plan totals. A section with no cells SHALL be omitted rather than leaving an empty divider.

#### Scenario: Split preserves layout and totals

- **GIVEN** a day contains Raided and actionable cells
- **WHEN** Raids Plan renders
- **THEN** cells in both sections use the same presentation
- **AND** relative order is preserved within each section
- **AND** day and whole-plan totals are unchanged and no replacement nodes are scheduled

#### Scenario: Every cell is raided

- **GIVEN** Day 1 contains planned cells and all of them are Raided
- **WHEN** Raids Plan renders
- **THEN** the day card and its original summary remain visible with only the "Raided" section
- **AND** this is not presented as goal completion or an empty plan

### Requirement: Material cells show progress and related units

Each material cell SHALL show the material's art, an `owned/target` badge (the merged progress at the start of that day, in item count units, anchored to each goal's current progression), and the portraits of up to two distinct units whose goals the material serves that day, followed by a `+N` count when more units share it. The badge SHALL use a success style when owned is at least target. Each cell SHALL be keyboard-focusable and have an accessible name containing the material name. Activating a cell SHALL NOT open any dialog.

#### Scenario: Overflow of related units

- **GIVEN** a Day N material cell serves goals for four distinct units
- **WHEN** Raids Plan renders
- **THEN** the cell shows the first two units' portraits in goal-priority order followed by `+2`

#### Scenario: A unit with two goals needing the material counts once

- **GIVEN** a unit has a rank goal and an ascend goal that both need the same material on Day N
- **WHEN** Raids Plan renders
- **THEN** the cell shows that unit's portrait once and its progress includes both goals' amounts

### Requirement: Material cell opens its material details

Hovering a material cell on desktop SHALL show a tooltip with the localized material name. Clicking or tapping the cell SHALL open the shared material details (see "Material details list every source"): a popover beside the cell at or above the 768px breakpoint, which stays open until the user clicks elsewhere or presses Escape, and a content-height bottom sheet with a drag handle below it (swipe down, tap outside or Escape closes it; it scrolls once it reaches 90% of the screen). Its title SHALL be the material's name. For a Schedule cell the details SHALL show the cell's owned / target, the localized names of the units it serves that day ("Needed by …"), and a "Raids" list of the day's scheduled nodes as "campaign node × raids".

#### Scenario: Details on desktop

- **GIVEN** a Purity Seal cell scheduled on 5 nodes for Calgar and Tigurius
- **WHEN** the user clicks the cell at or above the 768px breakpoint
- **THEN** a popover titled "Purity Seal" shows its owned / target, "Needed by Marneus Calgar, Chief Librarian Tigurius", the first four nodes each with its raid count and "Show 1 more"

#### Scenario: Hover names the material

- **WHEN** the user hovers a material cell at or above the 768px breakpoint
- **THEN** a tooltip names the material, and nothing else opens until the cell is clicked

#### Scenario: Details on mobile

- **WHEN** the user taps a material cell below the 768px breakpoint
- **THEN** the same details open in a bottom sheet titled with the material's name, with no tooltip

### Requirement: Material details say when the plan is done farming it

The material details (Plan > Schedule cells, the material icons of Dailies > Raids and Home's Daily raids, and Plan > Insights) SHALL show, below the have / need and "Needed by" lines, one line on what the plan does for the material:

- "In your plan: done by <date> · N raids · N energy" when the plan raids it: the date of the last plan day on which a raid farms it (items farmed above zero), and the raids and energy summed over every plan day that farms it.
- "In your plan: can't be farmed", with the block reason beneath, when a goal in the plan is blocked on it (a blocker names it, or the goal is blocked as a whole while it raids the material).
- "Not in your plan" when the plan never raids it.

The plan SHALL be the page's own run (the selected project's on Raids, Schedule and Home); Insights passes its own estimate (`goals-insights-materials`).

#### Scenario: A material the plan raids

- **GIVEN** a plan that raids Ceramite 1,240 times for 7,440 energy, last on January 9
- **WHEN** the player opens Ceramite's details
- **THEN** they show "In your plan: done by Jan 9 · 1,240 raids · 7,440 energy"

#### Scenario: A material the plan doesn't raid

- **GIVEN** a plan that never raids Ceramite
- **WHEN** the player opens Ceramite's details
- **THEN** they show "Not in your plan"

### Requirement: Material details list every source

The material details (Plan > Schedule cells, and the material icons of Dailies > Raids and Home's Daily raids, see `daily-raids-today` "Material icons open their details") SHALL list, for an upgrade material or character shards, under "Also available from", the resource's other catalog sources in three separately labelled groups, each omitted when empty:

- "Campaigns": standing-campaign nodes that drop it,
- "Campaign events": campaign-event nodes that drop it,
- "Shops": shops that sell it, each with its cheapest listing (quantity and price in the shop's currency).

Campaign and campaign-event groups SHALL exclude nodes the details' day already raids for it, and on today's details the nodes with no real attempts left today. They SHALL list nodes the plan could raid first, then nodes the plan cannot use (campaign not unlocked or progressed far enough, campaign event not running or reached, or a Raids Filter excludes it), each marked with a lock icon labelled "Locked". A locked node SHALL show how far away it is, as Goals' "Unlocks at" does: "N battles to go" counting the campaigns that must be cleared first ("not started, N battles to go" on a track with no progress), or "during the campaign event" for a campaign-event node, with any other blocker (Power Level, missing core heroes, a campaign to clear first) on its own line beneath. Locked nodes SHALL be ordered closest first, as "Unlocks at" orders them; a locked node "Unlocks at" doesn't list (one a Raids Filter excludes) follows them in catalog order with no distance.

Every list in the details (Raids and each source group) SHALL show four entries, then a "Show N more" link button (N the hidden count) that expands the list in place, becoming "Show fewer" (with `aria-expanded`). The sources and distances SHALL be computed only while the details are open. The whole "Also available from" section SHALL be omitted when every group is empty.

#### Scenario: Grouped sources

- **GIVEN** an upgrade cell scheduled on Indomitus Elite 1, whose material also drops at a campaign-event node the player hasn't reached and is sold in the Arena shop
- **WHEN** the user opens the cell's details
- **THEN** "Also available from" shows a "Campaign events" group with that node, a "Locked" icon and "during the campaign event", and a "Shops" group with the Arena shop and its price; there is no "Campaigns" group and Indomitus Elite 1 is not repeated

#### Scenario: Locked nodes closest first

- **GIVEN** a material that drops at 6 locked standing-campaign nodes, the closest 3 battles away and the next 20 battles away behind Power Level 50
- **WHEN** the user opens its details
- **THEN** the Campaigns group lists the 3-battles node first with "3 battles to go", then the 20-battles node with "Reach Power Level 50 (you're at 40)" beneath it, then two more, and "Show 2 more" reveals the last two

#### Scenario: Shard cell

- **GIVEN** a shard cell for a character whose shards also drop at an unraided campaign node and are sold in a shop
- **WHEN** the user opens the cell's details
- **THEN** the same grouped sources are listed for that character's shards

### Requirement: Every day separates raided materials

Every day card SHALL present its Raided cells in a separate section labelled "Raided", placed after the actionable cells. A cell SHALL be Raided on any day when its merged owned amount is at least its merged target at the start of that day. On Day 1 only, a cell SHALL also be Raided when every node it is scheduled on has real synced attempts left today of exactly zero. Nodes with positive or unknown real attempts SHALL NOT count as exhausted. There SHALL be no control to toggle this.

Assumption: real synced attempt counts describe today only; future days have no real attempt data, so the exhausted-node condition applies to Day 1 only.

#### Scenario: Day 1 cell with every node exhausted is Raided

- **GIVEN** Day 1 has a cell scheduled on two nodes, both with zero real attempts left today, and another cell with attempts remaining
- **WHEN** Raids Plan renders
- **THEN** the cell with attempts remaining appears in the actionable section
- **AND** the exhausted cell appears after it, under a "Raided" divider

#### Scenario: Partially exhausted cell stays actionable

- **GIVEN** a Day 1 cell is scheduled on two nodes, one with zero real attempts left and one with unknown attempt data
- **WHEN** Raids Plan renders
- **THEN** the cell stays in the actionable section

#### Scenario: Future day cell already satisfied is Raided

- **GIVEN** on Day 4 a material cell's merged progress at the start of the day is 12/12
- **WHEN** Raids Plan renders Day 4
- **THEN** that cell appears under Day 4's "Raided" divider with a success-styled badge

#### Scenario: Future day ignores real attempts

- **GIVEN** a battle has zero real attempts left today and is scheduled on Day 1 and Day 2
- **WHEN** Raids Plan renders
- **THEN** its Day 1 cell is Raided if every Day 1 node is exhausted, and its Day 2 cell stays actionable unless Day 2's merged progress already meets its target

#### Scenario: Refreshed attempt data moves cells between sections

- **GIVEN** a Day 1 cell is actionable
- **WHEN** refreshed data reports zero remaining attempts for every node it is scheduled on
- **THEN** the cell moves to the "Raided" section without user action, and returns if later data reports positive attempts

### Requirement: Character filter bar highlights a unit across days

Above the day strip, Raids Plan SHALL show a bar of the distinct unit portraits that have at least one actionable cell, projected shop purchase or projected Onslaught run anywhere in the full plan (including days not yet revealed), in goal-priority order. A unit with a shop purchase or an Onslaught run on a day SHALL also appear among that day card's unit portraits. Selecting a portrait SHALL mark it selected, dim every cell, shop purchase and Onslaught run on every day card that does not serve that unit, and show controls to jump to that unit's first and last scheduled day (a single control when both are the same day), where a scheduled day is one with an actionable cell, a shop purchase or an Onslaught run for that unit. Selecting the selected portrait again SHALL clear the filter. Each portrait SHALL be a toggle button with the unit's localized name as its accessible name and a pressed state.

#### Scenario: Selecting a unit dims unrelated cells

- **GIVEN** Calgar and Tigurius both have cells in the plan
- **WHEN** the user selects Calgar in the filter bar
- **THEN** on every day card, cells not serving Calgar are dimmed and cells serving Calgar are not
- **AND** selecting Calgar again restores every cell

#### Scenario: A shop-only unit is in the filter bar

- **GIVEN** Kharn's only scheduled work is war-shop purchases and Calgar has raid cells
- **WHEN** Schedule renders
- **THEN** the filter bar shows both portraits
- **AND** selecting Kharn dims Calgar's cells and every shop purchase not for Kharn, and offers jumps to Kharn's first and last shop day

#### Scenario: An Onslaught-only unit is in the filter bar

- **GIVEN** Kharn's only scheduled work is Onslaught runs
- **WHEN** Schedule renders and the user selects Kharn
- **THEN** every other unit's cells, purchases and runs are dimmed and jumps to Kharn's first and last Onslaught day are offered

#### Scenario: Jump to a unit's last day beyond the revealed days

- **GIVEN** only three days are revealed and Tigurius's last scheduled day is Day 9
- **WHEN** the user selects Tigurius and activates the "Day 9" jump
- **THEN** all days are revealed and the strip scrolls so that Day 9's card is in view

#### Scenario: Jumps on mobile

- **GIVEN** Raids Plan is viewed below the 768px breakpoint
- **WHEN** the user selects a unit and activates its first-day jump
- **THEN** the strip scrolls so that day's card is in view, and the filter bar wraps without horizontal page overflow

#### Scenario: No filter bar without scheduled units

- **GIVEN** the plan has no actionable cells, shop purchases or Onslaught runs on any day
- **WHEN** Raids Plan renders
- **THEN** no filter bar is shown

### Requirement: Schedule is a Plan section page

The multi-day plan SHALL be the Plan section's **Schedule** page at `/plan/schedule`, listed after Insights in the Plan section's child pages. `/dailies/raids/plan` SHALL NOT be a route. Wherever another spec says "Raids Plan", it means Schedule.

#### Scenario: Schedule is reachable from the Plan section

- **WHEN** the user opens the Plan section's child-page picker (mobile header tabs, desktop sidebar flyout, or navigation search)
- **THEN** Schedule is listed alongside Goals, Projects, and Insights, and activating it opens `/plan/schedule`

#### Scenario: The former sub-tab path is not a route

- **WHEN** the user opens `/dailies/raids/plan`
- **THEN** the app treats it as an unknown route, the same as any other path it does not serve

#### Scenario: Content is unchanged by the move

- **GIVEN** an account-wide plan that takes 5 days
- **WHEN** `/plan/schedule` renders
- **THEN** it shows the same whole-plan summary, day columns, density toggle, and Show all days behavior the page showed under Dailies

### Requirement: Raids Plan is not event-optimised

The Raids Plan SHALL NOT show event points or event names on day cards, whether or not an HSE is active or scheduled within the plan horizon; its schedule is event-agnostic (see `daily-raids-home-screen-event` "Event points affect only the HSE tab's farm list").

#### Scenario: Event inside the plan horizon

- **GIVEN** an HSE window covers Days 2-4 of the plan
- **THEN** no day card shows event points or event names

### Requirement: Day cards list shop purchases after the raided materials

Every day card that has at least one projected shop purchase SHALL present them in a section labelled "Shops", placed after the "Raided" section (and after the actionable cells when there is no Raided section). Each purchase SHALL show the shop's localized name, the portrait of the unit the purchase serves, the expected number of purchases, what it buys — for a shard offer the expected shards, for a Mythic-material offer the material's art and localized name with the expected item count — and the currency icon with the currency spent. Purchases of the same offer for goals of different units SHALL be listed per unit (a unit's goals stay merged into one row), and together SHALL NOT exceed that offer's daily capacity (see `goal-farming-estimates`). A day with no shop purchase SHALL NOT render the section or its divider. The section SHALL appear on both desktop and mobile layouts and SHALL NOT make the day card exceed its fixed height; it scrolls with the card's grid like the other sections. A shop purchase SHALL NOT be shown as raids, SHALL NOT count toward the day's energy or raid totals, and SHALL NOT be dimmed or removed by the Raided rule.

#### Scenario: Shops section follows Raided

- **GIVEN** Day 3 has an actionable cell, a Raided cell and a projected war-shop purchase for Kharn
- **WHEN** Schedule renders
- **THEN** Day 3 shows the actionable cell, then the "Raided" divider and cell, then a "Shops" divider listing the war-shop purchase for Kharn

#### Scenario: Day without purchases

- **GIVEN** Day 4 has no projected shop purchase
- **WHEN** Schedule renders
- **THEN** Day 4 shows no "Shops" divider

#### Scenario: Shop-only goal

- **GIVEN** the only in-scope goal is an Unlock goal for a shop-only unit
- **WHEN** Schedule renders
- **THEN** its day cards show only a "Shops" section, with no actionable or Raided cells

#### Scenario: Mythic-material purchases

- **GIVEN** the Ragnar Rank goal from the `goal-farming-estimates` Venerable Battle Mark worked example, with reference date Monday 2026-10-05
- **WHEN** Schedule renders Day 2 (Tue)
- **THEN** its "Shops" section lists a Crusade purchase for Ragnar of 3 purchases, 3 Venerable Battle Mark, 1290 crusade currency, and a Guild purchase for Ragnar of 2 purchases, 2 Venerable Battle Mark, 1800 Guild Credits, each with the Venerable Battle Mark art

#### Scenario: Shared offer split across goals

- **GIVEN** the two-goal shared-capacity worked example in `goal-farming-estimates`
- **WHEN** Schedule renders Day 6 (Sat)
- **THEN** the "Shops" section lists the Guild offer twice — 0.25 Venerable Battle Mark for Ragnar and 0.25 for the Dreadnought — totalling its 0.5 daily expected capacity

### Requirement: Day cards list Onslaught runs after the shop purchases

Every day card that has at least one projected Onslaught run SHALL present them in a section labelled "Onslaught", placed after the "Shops" section (and after the Raided or actionable cells when there is no Shops section). Each entry SHALL show the unit's portrait, the expected number of runs and the expected shards. A day with no Onslaught run SHALL NOT render the section or its divider. The section SHALL appear on both desktop and mobile layouts, scroll with the card's grid within its fixed height, and be dimmed by the character filter like any other entry. Onslaught runs SHALL NOT be shown as raids and SHALL NOT count toward the day's energy or raid totals.

#### Scenario: Onslaught follows Shops

- **GIVEN** Day 2 has a projected war-shop purchase and a projected Onslaught run for Kharn's Ascension goal
- **WHEN** Schedule renders
- **THEN** Day 2 shows the "Shops" divider and purchase, then the "Onslaught" divider and run

#### Scenario: Day without Onslaught runs

- **GIVEN** Day 5 has no projected Onslaught run
- **WHEN** Schedule renders
- **THEN** Day 5 shows no "Onslaught" divider

#### Scenario: Onslaught-only goal

- **GIVEN** the only in-scope goal is an Ascension goal whose only selected source is Onslaught
- **WHEN** Schedule renders
- **THEN** its day cards show only an "Onslaught" section, with no raid cells

### Requirement: The Raids Plan includes Upgrade goals

The Raids Plan and Schedule SHALL include the farming need of Active Upgrade goals in the same
global priority order and daily energy budget as every other goal, using the same demand as Today.

#### Scenario: Upgrade goal on later days

- **GIVEN** an Active Upgrade goal whose need does not fit in today's energy
- **WHEN** the Schedule is shown
- **THEN** its remaining raids appear on following days after higher-priority goals

### Requirement: Day cards show only the goals that receive Onslaught runs that day

A day card's "Onslaught" section SHALL list only the units whose goals receive runs from the shared
Onslaught pool on that day (see goal-farming-estimates: _Onslaught tokens are shared across goals
in priority order_). It SHALL NOT list every goal with Onslaught selected.

#### Scenario: Two Onslaught goals

- **GIVEN** Kharn (priority 1) and Calgar (priority 2) Ascension goals both select Onslaught, and
  Kharn needs Onslaught runs through Day 2
- **WHEN** Schedule renders
- **THEN** Day 1 lists only Kharn under "Onslaught"
- **AND** Calgar first appears under "Onslaught" on the day Kharn's need is met (sharing that
  day's leftover runs) or later

### Requirement: Day 1 starts from today's real attempts and energy

Raids Plan's Day 1 SHALL cap each node at the player's real attempts left today and SHALL spend only the daily energy limit less the real energy spent today; later days SHALL start with fresh attempts and the full limit. A need that cannot be raided on Day 1 because its nodes are raided out SHALL carry to the following days, so every Active goal with a farmable need is scheduled on some day. Goal completion dates on the Plan SHALL follow from this schedule.

#### Scenario: Goal raided out today is scheduled tomorrow

- **GIVEN** a goal still needs 4 of a material whose only node has 0 attempts left today
- **WHEN** Raids Plan renders
- **THEN** Day 1 has no cell for that material, and Day 2 schedules its 4 raids

### Requirement: Schedule uses the shared project selection

Schedule SHALL provide a project selector using the shared project-selector component, right-aligned in its own row with the Planning Settings trigger trailing after it. Its selection SHALL be the shared, remembered one (see `goals-navigation`), defaulting to "All goals" (the account-wide plan). A failed project-list load SHALL NOT be reported as a plan failure; with no projects the page SHALL derive its state from Active goals.

#### Scenario: Default is all goals

- **WHEN** Schedule loads with no project chosen before
- **THEN** the selector reads "All goals" and the account-wide plan renders

#### Scenario: Selecting a project narrows the plan

- **WHEN** the user selects project B on Schedule
- **THEN** the summary and day columns recompute for project B's Active goals in global order

#### Scenario: Today follows the selection

- **GIVEN** project B is selected on Schedule
- **WHEN** the user opens Dailies › Raids
- **THEN** Today shows project B selected

#### Scenario: Reload keeps the selection

- **GIVEN** project B is selected on Schedule
- **WHEN** the user reloads `/plan/schedule`
- **THEN** project B is still selected

#### Scenario: Project list fails to load

- **GIVEN** project-list loading fails but global goals load
- **WHEN** Schedule loads
- **THEN** it renders the account-wide plan and does not show a project-list error as a plan error

#### Scenario: No projects

- **GIVEN** no projects are available but global goals load
- **WHEN** Schedule loads
- **THEN** it derives its empty or populated state from Active goals, not project count

### Requirement: Day cards grow to show their whole grid

Each day card SHALL be at least as tall as the viewport below the strip's top edge (with a readable floor) and SHALL grow to show its whole material grid, with no vertical scroll inside the card; the page SHALL scroll instead. Each card SHALL keep its own height; a long day SHALL NOT stretch the other cards. Day cards SHALL always show their material grid; there SHALL be no control to collapse it.

#### Scenario: Long day grows instead of scrolling inside its card

- **GIVEN** Day N has more material cells than fit in the viewport below the strip
- **WHEN** Raids Plan renders
- **THEN** Day N's card shows every cell without a scroll inside the card, and the page scrolls to reach the bottom of it

#### Scenario: Short plan still fills the screen

- **GIVEN** every revealed day has only a few cells
- **WHEN** Raids Plan renders
- **THEN** every day card reaches down to the bottom of the viewport, as before

#### Scenario: A long day doesn't stretch its neighbours

- **GIVEN** Day 2 has more cells than fit in the viewport and Day 1 and Day 3 have only a few
- **WHEN** Raids Plan renders
- **THEN** Day 2's card is taller than the viewport, and Day 1 and Day 3 keep the viewport-fill height

#### Scenario: Grids mount as cards approach the viewport

- **GIVEN** all days are revealed and most are off-screen in the strip
- **WHEN** Raids Plan renders
- **THEN** every day card's header renders immediately, and a card's grid renders no later than when the card scrolls within about one card width of the visible area, after which it stays rendered

### Requirement: Schedule follows the raid settings

Plan > Schedule SHALL plan every day with the account's raid settings (`plan-raid-settings`) and the "Plan options" chips the player turned on in Raids during this visit (`daily-raids-today` "Today quick filters"): raid order, Fewer raids and Raidable only. The Raids Filters SHALL NOT change Schedule.

While the raid order is Combined, every Schedule day SHALL be planned from the same pool as Today: every in-scope goal's remaining need summed per resource over all its stages, spent longest-to-finish first, ignoring goal priority. This overrides the goal-priority farm order and cell order of "Raids Plan's per-day material schedule".

While the order is Combined:

- A cell's owned / target SHALL cover every in-scope goal, in item count units: on Day 1 the same figure as the material's Raids card, and on Day N that figure plus the expected drops of Days 1 to N - 1, rounded down and never above the target.
- A cell SHALL keep the pooled order (longest to finish first) and SHALL show the portraits of the units whose goals still lack the material at the start of that day, in goal-priority order. Stock and expected drops go to goals in priority order, so a goal stops counting as lacking once they cover it and every goal above it.
- The cell's details SHALL name under "Needed by" the units of every goal the figure counts, those already covered included.
- The whole-plan summary, the day totals, the unit filter and the "In your plan" line SHALL come from the pooled plan.
- One line below the toolbar SHALL say that goals are planned as one list and that counts cover every goal, with a control that opens Planning Settings.

While a chip from Raids changes the plan, one line below the toolbar SHALL name the chips that are on and link to Dailies > Raids, where they are.

Assumptions:

- An elite node has 6 attempts a day at 10 energy, and an Epic material drops there at an expected 0.714 per raid.
- Drops are random, so later days are expectations.

#### Scenario: Counts match Raids

- **GIVEN** Yazaghor (priority 1) needs 8 Hypermaterial Shifters, Ahriman (priority 2) needs 24 for D2 to A2 (8 per rank-up), the player holds 8, and the raid order is Combined
- **WHEN** the player opens Schedule and the pool raids Saim-Hann Elite 27 six times on each of Days 1 to 3
- **THEN** Day 1's cell reads 8/32, the figure on the Raids card
- **AND** Day 2 reads 12/32 (8 + 6 × 0.714 = 12.28) and Day 3 reads 16/32 (8 + 12 × 0.714 = 16.57)
- **AND** each cell shows Ahriman's portrait only, and its details say "Needed by Yazaghor, Ahriman"

#### Scenario: Today matches Raids' list

- **GIVEN** the raid order is Combined and no Raids Filter is applied
- **WHEN** the player opens Schedule
- **THEN** its Today card raids the same nodes the same number of times as Today's plan on Raids

#### Scenario: By priority

- **GIVEN** the raid order is By priority
- **WHEN** the player opens Schedule
- **THEN** it is planned in goal-priority order, each cell counts toward the current milestone of the goals it is raided for, and no line about one list is shown

#### Scenario: A chip turned on in Raids

- **GIVEN** the account's settings are the defaults
- **WHEN** the player turns on Fewer raids in Raids and opens Schedule
- **THEN** Schedule uses the Fewer raids locations, and a line names Fewer raids with a link back to Raids

### Requirement: Schedule has a plan while any day has work

Schedule SHALL show its day cards whenever at least one day of the plan has a raid, a shop purchase or an Onslaught run, even when today has none. It SHALL show its "nothing to farm" state only when no day has any of them and there is no blocked goal to report.

#### Scenario: Raids start tomorrow

- **GIVEN** every node the in-scope goals farm is raided out today
- **WHEN** Schedule renders
- **THEN** Day 2 lists the raids that continue tomorrow

#### Scenario: A shop-only goal with no offer today

- **GIVEN** the only in-scope goal is supplied by a shop offer that comes tomorrow
- **WHEN** Schedule renders
- **THEN** Day 2 shows its "Shops" section
