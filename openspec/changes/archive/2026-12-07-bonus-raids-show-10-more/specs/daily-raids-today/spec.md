## MODIFIED Requirements

### Requirement: Bonus Raids

Today SHALL show a Bonus raids card: upgrades or shards that receive zero raids under the real daily energy budget but would receive at least one raid if energy were unlimited. The card's header SHALL say that these raids apply if energy is left. While the daily energy limit is not spent, an upgrade or shard that already receives at least one raid in the real schedule SHALL NOT appear in Bonus Raids; once it is spent, the rule below applies instead. Bonus Raids SHALL be ordered by the same goal-priority order the main schedule uses. Below the limit, when no entry qualifies, the Bonus raids card SHALL NOT be rendered.

Below the limit, Bonus Raids SHALL initially display only the top 3 qualifying entries in that order. When more entries qualify than are shown, Today SHALL show a "Show N more" control beneath the visible entries, where N is the number the next activation reveals: 10, or fewer when fewer are left. Each activation reveals the next N entries in place (still in the same order, still grouped by goal per the grouping requirement above). Once more than the top 3 are shown, a "Show less" control SHALL return to the top 3. Below the limit the card SHALL also show a "Full schedule" link to Plan › Schedule. How many entries are shown SHALL NOT be stored in the URL, and SHALL return to the top 3 whenever the project, the quick filters or Raids Filters change.

Once the real energy spent today (from the player's synced attempts, the same figure Today's energy tile shows) reaches or exceeds the daily energy limit (`planningSettings.dailyEnergy`), Bonus Raids SHALL be the only raids list on Today: the Today's plan card SHALL NOT be shown, and the Bonus raids card SHALL take its place in the dashboard (the same tracks, the same card grid inside goal groups), with a short caption as the first line of its body stating that the daily energy limit has been reached. Bonus Raids SHALL then list every raid still open today rather than only the upgrades and shards the real schedule left unraided: today's schedule recomputed with unlimited energy and with each node's raids capped at the player's real attempts left today, so an upgrade or shard the real schedule already raided keeps its remaining farming, in goal-priority order ahead of lower-priority goals. A node whose real attempts-left data is unavailable keeps its full daily attempt cap. For such a capped node, the attempts left stand in for its daily attempt cap when the row decides whether to show "N upgrades left" (Today's raid schedule shows what is left to farm). The Bonus Raids entries keep the same goal grouping, goal-priority order and exhausted-node exclusion described above, and SHALL all be shown, with no top-3 truncation, no "Show N more" or "Show less" control and no Full schedule link. When the limit is reached and no Bonus Raids entry remains, the Bonus raids card SHALL still be shown, with a caption stating that the limit is reached and no bonus raids are left. Below the limit, Today's plan and Bonus Raids render unchanged, except that when Today's plan has no entries but Bonus Raids do, the Bonus raids card SHALL take the plan's place (top 3 with "Show N more" and the Full schedule link, no limit caption) instead of sitting beside an empty plan card. When no synced attempt data is available the energy spent is 0, so Today renders unchanged; a daily energy limit of 0 or less is treated as no limit. The Raids Plan tab is unaffected.

Assumptions:

- Energy spent today is the account-wide real spend from synced attempts at standing campaign nodes (Today's "Today shows real daily energy usage" requirement); it is not capped at the limit.
- The daily energy limit is `planningSettings.dailyEnergy` (default 288 when unset).
- Below the limit, Bonus Raids are computed from an unlimited energy budget at each node's full daily attempt cap. Once the limit is reached they are the raids left today: an unlimited energy budget with each node capped at the player's real attempts left (`live-progress.battleAttempts[].attemptsLeft`, standing and event-campaign nodes alike).
- A node's daily attempt cap is shared by every goal and material raided there, in goal-priority order; the real attempts left lower that shared cap.
- Upgrades already farmed today are counted through the synced inventory, so each goal's remaining need already reflects them.

#### Scenario: A zero-raid upgrade appears as a bonus raid

- **GIVEN** an upgrade has an in-scope goal need but the real energy budget is exhausted before any raid against it is planned, while an unlimited budget would raid it at least once
- **WHEN** Today loads
- **THEN** that upgrade appears in Bonus Raids, listing the node(s) and raid count an unlimited budget would have used

#### Scenario: A partially-raided upgrade is excluded from Bonus Raids

- **GIVEN** an upgrade receives at least one raid in the real schedule but not enough to fully clear its need, and the daily energy limit is not yet spent
- **WHEN** Today loads
- **THEN** that upgrade does not appear in Bonus Raids, even though additional energy would raid it further

#### Scenario: Bonus Raids ordering

- **GIVEN** two or more upgrades qualify for Bonus Raids, belonging to goals of different priority
- **WHEN** Today loads
- **THEN** Bonus Raids lists them in the same goal-priority order as the main schedule, not by any other ranking

#### Scenario: Bonus Raids truncated to top 3 with a Show more control

- **GIVEN** 25 entries qualify for Bonus Raids and the energy limit is not spent
- **WHEN** Today loads
- **THEN** only the first 3 entries (in goal-priority order) are shown, followed by a "Show 10 more" control and a "Full schedule" link, and the remaining entries are not rendered until that control is activated

#### Scenario: Show more reveals 10 at a time

- **GIVEN** Bonus Raids is showing the top 3 of 25 entries
- **WHEN** the user activates "Show 10 more"
- **THEN** entries 4–13 are revealed in place, in the same goal-priority order, still grouped by goal, the control still reads "Show 10 more", and a "Show less" control appears
- **AND WHEN** the user activates "Show 10 more" again
- **THEN** entries 14–23 are revealed and the control reads "Show 2 more"
- **AND WHEN** the user activates "Show 2 more"
- **THEN** all 25 entries are shown, there is no "Show N more" control, and "Show less" remains
- **AND WHEN** the user activates "Show less"
- **THEN** only the first 3 entries are shown again

#### Scenario: Full schedule opens Plan › Schedule

- **GIVEN** the energy limit is not spent and Bonus Raids has entries
- **WHEN** the user activates "Full schedule"
- **THEN** Plan › Schedule opens

#### Scenario: 3 or fewer entries need no truncation

- **GIVEN** 3 or fewer entries qualify for Bonus Raids
- **WHEN** Today loads
- **THEN** all qualifying entries are shown and no "Show N more" control is displayed

#### Scenario: No bonus raids available

- **GIVEN** the energy limit is not spent and no upgrade or shard qualifies for Bonus Raids (every farmable need is either fully covered by the real schedule or would still receive zero raids even with unlimited energy)
- **WHEN** Today loads
- **THEN** no Bonus raids card is rendered, and the next card in its stack moves up

#### Scenario: Bonus Raids become the only list once the energy limit is spent

- **GIVEN** the daily energy limit is 288 and the player's synced attempts today have spent 288 energy, and Bonus Raids has entries at nodes with attempts left
- **WHEN** Today loads
- **THEN** the Today's plan card is not shown, and the Bonus raids card takes its place as the only raids list, captioned that the daily energy limit has been reached

#### Scenario: Bonus Raids keep the top-3 truncation after the limit is spent

- **GIVEN** the energy limit is spent and 6 Bonus Raids entries have a node that is not exhausted
- **WHEN** Today loads
- **THEN** the top-3 truncation no longer applies: Bonus Raids shows all 6 entries in goal-priority order, with no "Show N more" control and no Full schedule link

#### Scenario: Below the energy limit nothing changes

- **GIVEN** the daily energy limit is 288 and the player's synced attempts today have spent 287 energy
- **WHEN** Today loads
- **THEN** Today's plan and Bonus Raids are both shown as before, with no limit-reached caption

#### Scenario: Empty plan below the limit

- **GIVEN** the energy limit is not spent, Today's plan shows no node (it has no entries, or every plan node has no real attempts left), and 4 entries qualify for Bonus Raids
- **WHEN** Today loads
- **THEN** the Today's plan card is not shown, and the Bonus raids card takes its place with the top 3 entries, a "Show 1 more" control, the Full schedule link and no limit-reached caption

#### Scenario: No synced attempts leave Today unchanged

- **GIVEN** no synced attempt data is available for today
- **WHEN** Today loads
- **THEN** the energy spent is 0, and Today's plan and Bonus Raids are shown as before

#### Scenario: Limit spent with no bonus raids left

- **GIVEN** the energy limit is spent and no Bonus Raids entry remains
- **WHEN** Today loads
- **THEN** the Today's plan card is not shown, and the Bonus raids card in its place says the daily energy limit is reached and no bonus raids are left

#### Scenario: Worked example, the top goal keeps its farming after the limit

- **GIVEN** the daily energy limit is 30 and the player's synced attempts today have spent 30 energy (3 raids at node B1, 10 energy each, daily cap 5, so 2 attempts are left)
- **AND** the top-priority goal (Snappa, Rank D1) still needs 8 of upgrade U1, dropped at B1 (1 per raid), and the second goal (Patermine, Rank B1) needs 2 of upgrade U2, dropped at node B2 (10 energy, cap 5, 1 per raid, no attempts used)
- **WHEN** Today loads
- **THEN** the real schedule at 30 energy would raid B1 3 times for U1 (30 energy), so the below-limit Bonus Raids would list only U2
- **AND** because the limit is spent, Bonus Raids instead list the raids left today: Snappa first with U1 at B1 for min(5 cap, 2 left) = 2 raids (8 − 2 = 6 still needed afterwards), then Patermine with U2 at B2 for min(5 cap, ⌈2 ÷ 1⌉ = 2) = 2 raids, 40 energy in all
- **AND** B1 shows no "N upgrades left" label, since its 2 planned raids reach its 2 attempts left

#### Scenario: A partly-raided upgrade stays in Bonus Raids after the limit

- **GIVEN** the energy limit is spent, and an upgrade received at least one raid in the real schedule but its node still has real attempts left today
- **WHEN** Today loads
- **THEN** that upgrade appears in Bonus Raids under its goal, at that node

#### Scenario: Raids left today respect the real attempts left

- **GIVEN** the energy limit is spent and a node with a daily cap of 5 has 2 real attempts left today
- **WHEN** Today loads
- **THEN** Bonus Raids plan at most 2 raids there across all goals, and a node with no real attempts left gets none
