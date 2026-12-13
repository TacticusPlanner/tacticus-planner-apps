## MODIFIED Requirements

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
