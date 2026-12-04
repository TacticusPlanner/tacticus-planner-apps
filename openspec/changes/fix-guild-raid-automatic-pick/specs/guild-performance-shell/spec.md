## MODIFIED Requirements

### Requirement: Every tab handles the shared states

Each tab body SHALL show, while the header, tabs and toolbar stay:

| State                    | When                                                          | Body                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                  | a read is in flight                                           | a skeleton of the tab's own layout, `aria-busy`, never a spinner alone                                                                                                |
| Load failure             | a read failed                                                 | a red-bordered card "Couldn't load Season 114" with Retry; the season switcher stays usable                                                                           |
| No season yet            | `latest` answers 404 `guildRaidSeasonNotFound`                | a dashed card "No raid data yet", saying hits appear after the first raid refresh, and that Leaders and Co-Leaders can refresh from the toolbar                       |
| No hits in the season    | the summary's `availableBosses` is empty, whatever the filter | a dashed card "No hits in season 114 yet", saying hits show up once the guild attacks and the data is refreshed, and that another season can be picked in the toolbar |
| Empty filter             | the filter matches no hit                                     | a dashed card "No hits match your filters" and Clear filters, which goes back to the guild's default filters                                                          |
| No boss picked           | the pick in the URL is empty                                  | "No bosses picked, so there's nothing to show." and Reset to default                                                                                                  |
| Waiting for confirmation | level is Guild totals (unconfirmed)                           | a warning alert above the body; the body shows what the level allows                                                                                                  |
| Own hits only            | level is Own hits only                                        | a dashed note that guild totals, best hits and other members' hits are hidden and averages are shown to compare                                                       |
| No access                | level is No access                                            | one centred notice with a lock icon; the toolbar keeps only the Season select                                                                                         |

No hits in the season SHALL take precedence over No boss picked and Empty filter: picking bosses cannot help in a season without hits.

A player who left the guild SHALL keep their label with a "Former" chip in every table and chart.

#### Scenario: Unconfirmed member

- **GIVEN** a member whose claim is pending
- **WHEN** they open Damage
- **THEN** the warning alert reads "Waiting for a leader to confirm your account. You can see guild totals now; your own hits appear once you're confirmed." above the guild figures

#### Scenario: A season without hits

- **GIVEN** a stored season the guild has no hits in yet, so the API's automatic pick and `availableBosses` are empty
- **WHEN** a member opens Leaderboard for that season
- **THEN** the body is the "No hits in season 114 yet" card instead of an empty leaderboard, and the toolbar's season switcher stays usable

### Requirement: The season switcher lists every stored season

The switcher SHALL list the summary's `seasons`, newest first, as "Season 115 · Live" for the newest season when it is not final, "Season 114 · Ended" for an older season that is not final yet (it ended, but the API has not read it once more), and "Season 113 · Final" for one that is final. Only the newest season can be live. On first visit without `season`, the page SHALL read `latest` and show the season it answered for. Choosing a season SHALL set `season` and keep the filters.

#### Scenario: Two seasons

- **GIVEN** stored seasons 114 (live) and 113 (final)
- **WHEN** a member opens the switcher
- **THEN** it lists "Season 114 · Live" then "Season 113 · Final", with 114 selected

#### Scenario: An ended season not final yet

- **GIVEN** stored seasons 115 and 114, both not final, and 113, final
- **WHEN** a member opens the switcher
- **THEN** it lists "Season 115 · Live", "Season 114 · Ended" and "Season 113 · Final"

### Requirement: The filter picks boss × rarity pairs

The Filters control SHALL be the shared `FiltersControl` in the toolbar's Find slot (form-width dialog on desktop, bottom sheet on mobile, changes applied as made, ghost "Clear filters" and "Done"), holding, in order:

1. "Bosses in the data": presets ("The loop", "Legendary + Mythic", "Clear"), then one row per rarity, the highest first, each holding a chip per set the season fought (the summary's `availableBosses`) in fight order. A chip leads with the set's position code (M1, L4: the rarity's initial and the 1-based set) over the boss's portrait and name. Activating a rarity's label toggles its row. "The loop" picks the five highest fought sets by rarity, then set; "Legendary + Mythic" every fought Legendary and Mythic set; "Clear" none. A pair the season never fought has no chip.
2. Encounters: Boss · Primes · Boss + primes, default Boss + primes.
3. Damage: Battle · Bomb · Battle + bombs.
4. Include killing blows: a switch, off by default.

A line under the toolbar SHALL read "the 5 highest bosses hit · boss and primes · battle hits · no killing blows" for the automatic default; a custom default names its rarities ("Legendary + Mythic bosses · …"). A non-default value SHALL show there as a removable chip: up to two picks by name, e.g. "Magnus (Legendary)", else "N picks", whose tooltip on hover and focus lists every pick by name and whose accessible name names them too; a tap still removes the chip. The Filters button SHALL carry a count badge of the four groups that differ from the default. Every set chip SHALL be a `role="checkbox"` button with `aria-checked` and a label such as "L4 · Riptide".

#### Scenario: On desktop

- **WHEN** a member presses Filters on desktop
- **THEN** a form-width dialog titled "Filters" opens, saying the filters apply to every tab, with "Clear filters" and "Done", and each change applies at once

#### Scenario: On mobile

- **WHEN** a member presses Filters on mobile
- **THEN** a bottom sheet opens with the same contents, set chips that wrap under each rarity's label, "Clear filters" at the top of the body and "Done", and each change applies at once

#### Scenario: Positions read first

- **GIVEN** season 114, with Legendary sets 1 to 5 and Mythic sets 1 to 3 fought
- **WHEN** a member opens Filters
- **THEN** the Mythic row reads M1, M2, M3 above the Legendary row's L1 to L5, each code over its boss, and "The loop" picks M1 to M3, L4 and L5

#### Scenario: A counted pick names its bosses

- **GIVEN** a pick of three boss × rarity pairs
- **WHEN** a member hovers over or focuses the "3 picks" chip
- **THEN** a tooltip lists the three pairs by name, such as "Magnus (Legendary)"
