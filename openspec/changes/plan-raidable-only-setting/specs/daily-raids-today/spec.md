## ADDED Requirements

### Requirement: The Raidable only chip is the account setting

The "Raidable only" chip on Today, HSE and HRE SHALL show and change the account's "Raidable only" setting (`plan-raidable-only`). It SHALL be offered whenever the page shows the chip row, whether or not the current plan has a manual battle. Its tooltip and the note shown while it is on SHALL say that it applies to every plan and goal date, not only to this page. When saving a change fails, the chip SHALL return to the stored value and an error message SHALL be shown. Quick repeated changes SHALL end on the last one chosen.

#### Scenario: Turning the chip on

- **WHEN** the player turns "Raidable only" on on Today
- **THEN** Today is planned without manual battles, and so are Schedule, Goals and the HSE and HRE raid lists

#### Scenario: No manual battle today

- **GIVEN** today's plan raids no manual battle and the setting is off
- **THEN** Today still offers the chip

#### Scenario: Save fails

- **WHEN** the player turns the chip on and saving fails
- **THEN** the chip shows off again, an error message is shown and no plan changes

## MODIFIED Requirements

### Requirement: Only the active campaign event is farmable

Standing campaign battles SHALL be eligible for raid calculations only once the player has reached them: a battle's `battleIndex` (the zero-based index `campaign-progress` payloads are keyed against for that battle's `{campaignGroupId, type}` track — distinct from the display-only `nodeNumber`) SHALL be at most that track's `highestCompletedBattleIndex`, per the `campaign-progress` chunk. That synced value is the highest index in the Tacticus API's `battles[]` list, which runs up to and including the frontier battle — the next battle not beaten yet. The frontier is eligible but SHALL be marked as a manual battle (it cannot be raided until it has 3 medals), as SHALL every battle the player's battle progress overrides record with fewer than 3 medals; the API carries no medal data. Manual battles stay eligible by default and carry a "Play manually" marker; the account's "Raidable only" setting (`plan-raidable-only`) removes them from the eligible set of every planner. A track with no `campaign-progress` entry yet SHALL be treated as not reached (no battle eligible). Unlike event campaigns, `campaign-progress` carries no separate completed-challenge-ids list, so a standing challenge battle SHALL be gated by the same `battleIndex` comparison as every other battle in its track, not treated as reachable in any order. An unreached standing battle SHALL be excluded from raid calculations the same way an unreached event-campaign battle already is: it SHALL NOT be scheduled a real raid, and a resource whose only farm location is such a battle SHALL have no farmable location today — the same outcome, not a distinct status or fallback presentation.

A battle belonging to an event campaign SHALL be eligible only when both:

1. its campaign group id equals `live-progress.activeCampaignEventId`, and
2. its node has been reached by the player, per that campaign-group-and-type's **effective event progress**: for a non-challenge node, its `nodeNumber` SHALL be at most one greater than the effective completed battle count; for a challenge node, its battle id SHALL appear in the effective completed challenge ids.

A non-challenge node of an event's Extremis track SHALL additionally require that tier to be open: the Standard track of the same campaign group is cleared (its effective completed battle count is at least the number of non-challenge Standard nodes in the catalog), or the Extremis track's effective completed battle count is above 0. In game, Extremis unlocks only once the Standard tier is completed (`eventExtremis{n}` requires `eventStandard{n}`), and the game can report an Extremis entry with nothing beaten before then, so that entry alone SHALL NOT make Extremis node 1 eligible.

An event track's frontier (the non-challenge node whose `nodeNumber` is exactly one greater than the effective completed battle count) is eligible but SHALL be marked as a manual battle, the same as a standing frontier: it has never been beaten, so it cannot be raided.

Effective event progress SHALL be resolved per `{campaignGroupId, type}`, separately for the completed battle count and the completed challenge ids, as the player's saved campaign-event manual override value when it is not null, else the `campaign-events-progress` synced value, else no progress, except that a manual completed battle count SHALL be used only when it is greater than the synced count (or no synced entry exists); otherwise the synced count is used. This is the same resolution the Campaign Events progress page displays (see `campaign-event-progress-editing`).

When no campaign event is active, all event-campaign battles SHALL be excluded. When a battle's campaign group and type has neither a synced `campaign-events-progress` entry nor a manual override value, that battle's node-reached condition SHALL be treated as not met (excluded), since a synced entry only exists once the player has started that tier. The same holds for each value on its own: a non-challenge node SHALL be treated as not reached when the track has neither a synced completed battle count nor a manual one, even if a manual challenge value exists for that track. Today SHALL wait for the saved overrides to load before calculating, and SHALL show its existing error state if they fail to load, the same way it treats saved Onslaught progress.

Assumptions this requirement depends on:

- An event campaign's non-challenge nodes are numbered sequentially starting at 1 within each `{campaignGroupId, type}` track, and `completedBattleCount` counts consecutively from that start — reaching node N requires having completed nodes 1..N-1. A manual override's `completedBattleCount` is interpreted the same way.
- A standing campaign's `battleIndex` is assigned sequentially starting at 0 within each `{campaignGroupId, type}` track (covering both challenge and non-challenge battles), and `highestCompletedBattleIndex` counts consecutively from that start the same way `campaign-progress` already reports to the Progress page.
- `campaign-events-progress` and `live-progress.battleAttempts` are independent signals: the former reliably distinguishes Standard from Extremis (unlike the latter, which is deliberately not used for this eligibility check — see "Today's raid schedule shows what is left to farm" and "Today shows real daily energy usage" for why). The same independence holds between `campaign-progress` and `live-progress.battleAttempts` for standing campaigns — this eligibility check SHALL NOT be used as the signal for whether a real synced attempt exists at a battle; "Today's Attempts section" and "Today shows real daily energy usage" are governed only by `live-progress.battleAttempts`, independent of whether this requirement currently judges that battle reached.
- The game reports only battles the player has beaten, so a synced completed battle count above the manual one means the manual value is stale (for example V1's default 0, saved as an override by the V1 import, or a value set during an earlier event run). A manual count can raise progress beyond a stale sync but never hides nodes the sync shows as reached. Manual challenge ids still replace the synced ones.

#### Scenario: One campaign event is active

- **GIVEN** the catalog contains standing campaign battles and battles from multiple event campaigns
- **AND** live progress identifies one active campaign event
- **WHEN** Today calculates the schedule
- **THEN** it includes reached standing battles and battles from that active event only

#### Scenario: No campaign event is active

- **GIVEN** the catalog contains standing and event campaign battles
- **AND** live progress has no active campaign event id
- **WHEN** Today calculates the schedule
- **THEN** it excludes every event campaign battle while retaining reached standing battles

#### Scenario: An unreached Extremis node is excluded even though its event is active

- **GIVEN** the active campaign event is "Adeptus Mechanicus" (`eventCampaign1`)
- **AND** `campaign-events-progress` for `{eventCampaign1, Extremis}` shows `completedBattleCount: 0` (or no entry at all)
- **AND** there is no manual override value for that track's completed battle count
- **AND** the catalog's only farm location for a needed material is node 12 of the Extremis track (`AME12`)
- **WHEN** Today calculates the schedule
- **THEN** `AME12` is excluded from eligible battles, and that material has no farmable location today (it does not appear in the schedule or Bonus Raids as farmable at `AME12`)

#### Scenario: Extremis node 1 stays closed until the Standard tier is cleared

- **GIVEN** the active campaign event is "Blood Angels" (`eventCampaign7`)
- **AND** `campaign-events-progress` shows `completedBattleCount: 10` for `{eventCampaign7, Standard}` and `completedBattleCount: 0` for `{eventCampaign7, Extremis}`
- **AND** there are no manual overrides for either track
- **WHEN** Today calculates the schedule
- **THEN** Extremis node 1 (`BAE01`) is excluded from eligible battles, while Standard nodes 1-11 remain eligible and Standard node 11 is marked as a manual battle
- **AND** once the Standard count reaches 30 (every non-challenge Standard node), `BAE01` becomes eligible and is marked as a manual battle

#### Scenario: A reached Standard node in the same active event remains eligible

- **GIVEN** the active campaign event is "Adeptus Mechanicus" (`eventCampaign1`)
- **AND** `campaign-events-progress` for `{eventCampaign1, Standard}` shows `completedBattleCount: 15`
- **AND** there is no manual override value for that track's completed battle count
- **AND** a needed material's farm location is node 12 of the Standard track (`AMS12`)
- **WHEN** Today calculates the schedule
- **THEN** `AMS12` remains eligible, since `12 <= 15 + 1`

#### Scenario: A manual override makes a node without synced data eligible

- **GIVEN** the active campaign event is "Adeptus Mechanicus" (`eventCampaign1`)
- **AND** `campaign-events-progress` has no entry for `{eventCampaign1, Extremis}`
- **AND** the player's saved override for `{eventCampaign1, Extremis}` has `completedBattleCount: 11`
- **AND** the catalog's only farm location for a needed material is node 12 of the Extremis track (`AME12`)
- **WHEN** Today calculates the schedule
- **THEN** `AME12` is eligible, since `12 <= 11 + 1`

#### Scenario: Synced progress wins over a lower, stale manual count

- **GIVEN** the active campaign event is "T'au Empire" (`eventCampaign3`)
- **AND** `campaign-events-progress` for `{eventCampaign3, Standard}` shows `completedBattleCount: 3`
- **AND** the player's saved override for `{eventCampaign3, Standard}` has `completedBattleCount: 0` (from the V1 import)
- **AND** "CE nodes only" is on and a needed material drops at node 4 of the Standard track (`TAS04`) and at standing campaign nodes
- **WHEN** Today calculates the schedule, Bonus Raids, or the raids left today once the energy limit is reached
- **THEN** `TAS04` is eligible, since `4 <= 3 + 1`, and the material is farmed there

#### Scenario: Challenge override and synced count resolve independently

- **GIVEN** the active campaign event is "Adeptus Mechanicus" (`eventCampaign1`)
- **AND** `campaign-events-progress` for `{eventCampaign1, Standard}` shows `completedBattleCount: 15` and `completedChallengeBattlesIds: []`
- **AND** the player's saved override for that track has `completedBattleCount: null` and `completedChallengeBattlesIds: ["AMS7B"]`
- **WHEN** Today calculates the schedule
- **THEN** non-challenge nodes use the synced count 15 and challenge node `AMS7B` is eligible

#### Scenario: A challenge-only override does not make regular nodes reachable

- **GIVEN** the active campaign event is "Adeptus Mechanicus" (`eventCampaign1`)
- **AND** `campaign-events-progress` has no entry for `{eventCampaign1, Extremis}`
- **AND** the player's saved override for that track has `completedBattleCount: null` and `completedChallengeBattlesIds: ["AME3B"]`
- **WHEN** Today calculates the schedule
- **THEN** challenge node `AME3B` is eligible and no regular Extremis node is, not even node 1

#### Scenario: Overrides fail to load

- **GIVEN** the saved campaign-event overrides request fails
- **WHEN** Today loads
- **THEN** Today shows its existing error state rather than calculating a schedule from synced data alone

#### Scenario: A goal-pinned farm location that hasn't been reached is excluded the same way

- **GIVEN** a goal's configuration pins a specific event-campaign node as its farm location (via `farmingLocationIds`)
- **AND** that node has not been reached per the effective event progress, exactly as in the "unreached Extremis node" scenario above
- **WHEN** Today calculates the schedule
- **THEN** that node is excluded from eligible battles regardless of being explicitly pinned, and the goal shows no farmable candidates for that resource today — the same outcome as an auto-selected unreached location, not a special case or a different failure mode

#### Scenario: An unreached standing node is excluded from raid calculations

- **GIVEN** `campaign-progress` for `{campaign1, Standard}` shows `highestCompletedBattleIndex: 10`
- **AND** the catalog's only farm location for a needed material is the Standard track's battle at `battleIndex: 13`
- **WHEN** Today calculates the schedule
- **THEN** that battle is excluded from eligible battles, since `13 > 10`, and that material has no farmable location today

#### Scenario: The frontier standing node is a manual battle

- **GIVEN** `campaign-progress` for `{campaign1, Standard}` shows `highestCompletedBattleIndex: 10`
- **AND** a needed material's only farm location is the Standard track's battle at `battleIndex: 10`
- **WHEN** Today calculates the schedule
- **THEN** that battle remains eligible and is marked "Play manually", since it is the frontier and has not been beaten yet
- **AND** with the "Raidable only" setting on, it is excluded and that material has no farmable location today

#### Scenario: A cleared standing node remains eligible

- **GIVEN** `campaign-progress` for `{campaign1, Standard}` shows `highestCompletedBattleIndex: 10`
- **AND** a needed material's farm location is the Standard track's battle at `battleIndex: 9`
- **WHEN** Today calculates the schedule
- **THEN** that battle remains eligible, since `9 < 10`

#### Scenario: A standing track with no progress entry has no battle eligible

- **GIVEN** `campaign-progress` has no entry for `{campaign2, Elite}`
- **AND** the Elite track's battle at `battleIndex: 0` and its battle at `battleIndex: 1` both farm a needed material
- **WHEN** Today calculates the schedule
- **THEN** neither battle is eligible

#### Scenario: A real synced attempt at an unreached standing battle still counts toward Today's Attempts and real energy usage

- **GIVEN** `campaign-progress` for `{campaign3, Standard}` shows `highestCompletedBattleIndex: 4` (battle at `battleIndex: 9` is therefore excluded from raid calculations)
- **AND** `live-progress.battleAttempts` nonetheless records `attemptsUsed: 2` at `{campaign3, Standard, battleIndex: 9}` today
- **WHEN** Today computes Today's Attempts and real daily energy usage
- **THEN** that attempt still appears in Today's Attempts with `attemptsUsed: 2`, and its energy is still included in the real energy-used total — this requirement's eligibility judgment does not suppress a real synced attempt record

### Requirement: Today quick filters

Today SHALL show a quick-filter chip row, captioned "Plan options" (they change how today's plan is built, not which rows are shown, so they are not called filters), on the page toolbar's chip row below the Find and View controls, with two chips: **Fewer raids** and **Combine goals**. Either, both or neither MAY be on. The row also holds the "Raidable only" chip, which is an account setting and follows its own rules (see "The Raidable only chip is the account setting"); "the chips" below means Fewer raids and Combine goals. Each chip SHALL carry a tooltip explaining what it does, and while a chip is on Today SHALL show one line under the row stating what it changes. The state SHALL be remembered per device (in this browser's storage, not the URL), so reload and opening Today again from the navigation restore the last chips chosen on this device; the HSE and HRE tabs show the same chips. It SHALL NOT be read from or written to the URL; unknown stored values are ignored.

The chips SHALL change only Today's plan and Bonus Raids (including the raids-left list after the daily energy limit). Plan > Schedule, Goals estimates and dates, Insights, the HSE and HRE tabs and the Home raids widget SHALL be computed as if both chips were off. The chips combine with the applied Raids Filters.

**Fewer raids**: after the preferred nodes are chosen (least energy per item among nodes that pass the Raids Filters), only the node(s) with the highest energy cost per battle SHALL be kept. Tied nodes left after that keep the expected-gold ordering. A goal's pinned farm locations SHALL be used as chosen.

**Combine goals** (in the spirit of V1's "By total materials" farm order): Today SHALL plan raids as if every in-scope goal (all goals, or the selected project's goals) were one goal, ignoring goal priority when spending energy. Inventory SHALL still be allocated to goals in priority order, and shop and Onslaught supply SHALL still be applied per goal in priority order. The remaining need of every in-scope goal, summed per resource across all of the goal's stages, SHALL form one pool, and the day's energy SHALL be spent on that pool longest-to-finish resource first (then greatest energy cost), with each node's daily attempt cap shared as usual. A resource SHALL be farmed at the nodes chosen for the highest-priority goal that needs it. Each raid entry SHALL be credited to the highest-priority goal still needing that resource (for goal totals). Today's plan and Bonus Raids SHALL then be shown as one combined list with no goal headers, ordered by each resource's pooled urgency: the days to finish it, longest first, then the energy to clear the resource's whole pooled need at the nodes it is farmed at, most first (the same order a goal group uses), with same-campaign upgrades of similar energy kept together as described under "Today and Bonus Raids prioritize long-running resources". Bonus Raids' top-entries cut SHALL be taken from that order. Each resource card SHALL show the have/need over every in-scope goal. This overrides "Today and Bonus Raids prioritize long-running resources" and goal-by-goal spending while the chip is on.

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
- **THEN** Today raids goal B's Legendary material, listed first in one combined list with no goal headers, and the note under the row says Plan and Goals dates still follow goal priority

#### Scenario: Combine goals pools all stages

- **GIVEN** a rank goal over several ranks whose later stage needs a slow material
- **WHEN** Combine goals is on
- **THEN** that later-stage material is part of the pool and can be raided today

#### Scenario: Both chips on

- **WHEN** Fewer raids and Combine goals are both on
- **THEN** the pooled schedule uses the Fewer raids node choice

#### Scenario: Other surfaces ignore the chips

- **GIVEN** Fewer raids or Combine goals is on
- **THEN** Plan > Schedule, Goals, Insights, the HSE and HRE tabs and the Home raids widget are unchanged

#### Scenario: State remembered per device

- **WHEN** the player turns on Combine goals
- **THEN** the URL does not change; reloading keeps the chip on, and opening Today from the navigation on the same device shows Combine goals on
