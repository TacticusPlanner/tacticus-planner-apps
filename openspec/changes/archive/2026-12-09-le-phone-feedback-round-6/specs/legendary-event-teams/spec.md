## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Each Event board lane column has a Teams section with one card per team

Each lane column of the Teams tab's Event board SHALL show a Teams section, under its unit table, listing that lane's teams in the order of the lane's sort (see "A lane's teams follow a sort") as one card per team. A card SHALL show the team name, its members in position order as unit chips five across the card (the `legendary-events-hub` unit chip's card layout, following the unit tile view, with rank shading per the Rank shading setting and the unit details) with a count badge ("N/5") whenever fewer than five members, the reserve member when present as a sixth chip with a dashed border, labelled as the reserve, a **coverage strip** beside the team name when the card is at least 28rem wide, and on a line of its own under the name on narrower cards, never squeezing the name out (so five named member chips keep a line of their own), with one fixed slot per lane objective in objective order (an objective the current members derive shows its icon and points; any other objective shows faint and does not count toward points, even when the team stores it, so a card never shows an objective its members don't meet as covered, and teams scan down by column), the clear depth as a **depth pill** in the card header ("1–n"; "No depth" when null; "Can't clear" at depth 0; read as "Battles 1–n" by assistive technology), in the caution colour when within 10% of the next battle, and a **depth bar** of one segment per lane battle filled through the depth, toned (set by you, or within 10% of the next battle) with no headline of its own, and an edit button that reveals the depth stepper (shown at once when there is no depth), a **Details** fold with the team's **points left** (see the points-left requirement), its **total power** and the last-run line, and an actions menu with Edit and Delete. A card SHALL offer no manual reordering (no drag handle, no Move up / Move down). The same team SHALL never be rendered more than once, whatever the number of objectives it covers. The section SHALL carry an explicit **Create team** button: in its header once the lane has a team, and as the one action of the lane's empty state while it has none; no scroll, swipe or other gesture SHALL create or open a team. A member chip SHALL be a button that opens the member's details (see the `legendary-events-hub` details requirement).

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
- **THEN** its header shows a "1–9" pill read as "Battles 1–9", and the depth bar fills nine segments with no headline of its own

#### Scenario: Points per battle on the card

- **GIVEN** an Alpha team covering objectives worth 20 and 25, with a displayed depth of 2, on a lane whose first two battles have battle points 32 and 28 and defeat-all 32, and no synced progress
- **WHEN** its card renders
- **THEN** it shows 274 points left in battles 1–2: battle 1 is 32 + 32 + 32 + 20 + 25 = 141 and battle 2 is 28 + 28 + 32 + 20 + 25 = 133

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

## REMOVED Requirements

### Requirement: Teams are reordered within their lane

**Reason**: Severyn's feedback (Dec 9 2026): manual reordering adds little; a lane's teams follow a chosen sort instead.

**Migration**: The API's reorder endpoint and each team's stored order stay; the stored order breaks ties in every sort and in the token plan. See "A lane's teams follow a sort".
