## MODIFIED Requirements

### Requirement: Today quick filters

Today SHALL show a quick-filter chip row, captioned "Plan options" (they change how today's plan is built, not which rows are shown, so they are not called filters), on the page toolbar's chip row below the Find and View controls, with two chips: **Fewer raids** and **Combine goals**. Either, both or neither MAY be on. Each chip SHALL carry a tooltip explaining what it does, and while a chip is on Today SHALL show one line under the row stating what it changes. The state SHALL be remembered per device (in this browser's storage, not the URL), so reload and opening Today again from the navigation restore the last chips chosen on this device; the HSE and HRE tabs show the same chips. It SHALL NOT be read from or written to the URL; unknown stored values are ignored.

The chips SHALL change only Today's plan and Bonus Raids (including the raids-left list after the daily energy limit), except that Combine goals SHALL also apply to Plan > Schedule and to the "In your plan" line of the material details on the pages that show the chips (`daily-raids-plan` "Schedule follows Combine goals"). Goals estimates and dates, Insights, the HSE and HRE tabs' lists and the Home raids widget SHALL be computed as if both chips were off, and so SHALL Plan > Schedule for Fewer raids. The chips combine with the applied Raids Filters.

**Fewer raids**: after the preferred nodes are chosen (least energy per item among nodes that pass the Raids Filters), only the node(s) with the highest energy cost per battle SHALL be kept. Tied nodes left after that keep the expected-gold ordering. A goal's pinned farm locations SHALL be used as chosen.

**Combine goals** (in the spirit of V1's "By total materials" farm order): Today SHALL plan raids as if every in-scope goal (all goals, or the selected project's goals) were one goal, ignoring goal priority when spending energy. Inventory SHALL still be allocated to goals in priority order, and shop and Onslaught supply SHALL still be applied per goal in priority order. The remaining need of every in-scope goal, summed per resource across all of the goal's stages, SHALL form one pool, and the day's energy SHALL be spent on that pool longest-to-finish resource first (then greatest energy cost), with each node's daily attempt cap shared as usual. A resource SHALL be farmed at the nodes chosen for the highest-priority goal that needs it. Each raid entry SHALL be credited to the highest-priority goal still needing that resource (for goal totals). The Today's plan card's header SHALL then say "all goals as one list" instead of "goal priority order". Today's plan and Bonus Raids SHALL then be shown as one combined list with no goal headers, ordered by each resource's pooled urgency: the days to finish it, longest first, then the energy to clear the resource's whole pooled need at the nodes it is farmed at, most first (the same order a goal group uses), with same-campaign upgrades of similar energy kept together as described under "Today and Bonus Raids prioritize long-running resources". Bonus Raids' top-entries cut SHALL be taken from that order. Each resource card SHALL show the have/need over every in-scope goal. This overrides "Today and Bonus Raids prioritize long-running resources" and goal-by-goal spending while the chip is on.

#### Scenario: Chips off

- **GIVEN** no chip has been turned on on this device
- **WHEN** Today loads
- **THEN** the schedule is identical to the schedule without this requirement

#### Scenario: Fewer raids picks the costlier tied node

- **GIVEN** a material's two cheapest nodes tie on energy per item, one at 6 energy per battle and one at 12
- **WHEN** Fewer raids is on
- **THEN** Today raids only the 12-energy node for that material, and the note under the row explains that tied locations with more energy per battle are used to save raids

#### Scenario: Combine goals farms a lower-priority goal's slow material first

- **GIVEN** goal A (priority 1) needs a material that finishes in 2 days and goal B (priority 2) needs a Legendary material that takes 9 days, and the day's energy covers only one of them
- **WHEN** Combine goals is on
- **THEN** Today raids goal B's Legendary material, listed first in one combined list with no goal headers, and the note under the row says Plan › Schedule follows the same list while Goals dates still follow goal priority

#### Scenario: Combine goals pools all stages

- **GIVEN** a rank goal over several ranks whose later stage needs a slow material
- **WHEN** Combine goals is on
- **THEN** that later-stage material is part of the pool and can be raided today

#### Scenario: Both chips on

- **WHEN** Fewer raids and Combine goals are both on
- **THEN** the pooled schedule uses the Fewer raids node choice

#### Scenario: Other surfaces ignore the chips

- **GIVEN** a chip is on
- **THEN** Goals, Insights, the HSE and HRE tabs' lists and the Home raids widget are unchanged, and Plan > Schedule changes only for Combine goals

#### Scenario: State remembered per device

- **WHEN** the player turns on Combine goals
- **THEN** the URL does not change; reloading keeps the chip on, and opening Today from the navigation on the same device shows Combine goals on

### Requirement: Material icons open their details

On Dailies > Raids (Today's plan and Bonus raids, both Group by options) and in Home's Daily raids rows, a material's icon SHALL be a button that names the material in a tooltip on desktop hover and, when clicked or tapped, opens the shared material details (`daily-raids-plan` "Material details list every source"): a popover beside the icon on desktop, a content-height bottom sheet on a phone, titled with the material's name. For a Raids or Home icon the details SHALL show the material's owned / target over every goal in the run, the units of every goal that total counts in goal-priority order ("Needed by …"), whether or not today raids it for them and including a goal the held stock already covers, a "Raids" list of today's raids for it across all its nodes as Plan > Schedule's day 1 has them, and every other source. A material icon outside a ready plan run (loading, or a list with no plan) only names its material.

#### Scenario: A material opened from Today's plan

- **GIVEN** Today raids Ceramite at Indomitus 1 for Bellator and Aleph-Null, and the player holds 265 of the 500 the goals need
- **WHEN** the user clicks Ceramite's icon
- **THEN** a popover titled "Ceramite" shows "265 of 500 owned", "Needed by Bellator, Aleph-Null", a "Raids" list with Indomitus 1 and its raids, and the other sources

#### Scenario: On a phone

- **WHEN** the user taps a material icon below the 768px breakpoint
- **THEN** the same details open in a bottom sheet titled with the material's name

#### Scenario: A goal the stock covers is still named

- **GIVEN** Yazaghor (priority 1) needs 8 Hypermaterial Shifters and Ahriman (priority 2) needs 24, and the player holds 8, which go to Yazaghor
- **WHEN** the user opens Hypermaterial Shifter's details on Raids
- **THEN** they show "8 of 32 owned" (8 + 24 = 32) and "Needed by Yazaghor, Ahriman", though today's raids are for Ahriman alone
