## MODIFIED Requirements

### Requirement: Potential mini map

The Lane overview card SHALL show one **roster potential line** and no map: "Roster potential: up to battle D" ("Roster potential: can't win battle 1" at depth 0), styled as a link (in the link colour, underlined, with a chevron), that opens the **Roster potential** details, a popover on desktop and a bottom sheet below 768px. The details SHALL open with the points left ("P of L points left") and the legend, then the reach lines and the map (on a phone the battle table instead). The plan wizard keeps the inline map. The map is one column per battle in order and six rows (defeat-all, then the lane's objectives in catalog order), each row labelled by its objective icon. Each cell SHALL show one state, in this precedence:

1. **Cleared**: the synced progress shows the cell cleared;
2. **Teams reach**: a saved team of the lane whose covered objectives include the row (any team for defeat-all) has a depth greater than the battle index, by the reachable-points depth rule;
3. **Roster can reach**: the row's potential depth is greater than the battle index;
4. **Out of reach**.

States SHALL be distinguishable without colour (cleared filled, teams reach outlined, roster can reach hatched, out of reach empty) and a legend SHALL name them. Each column SHALL have an accessible label and tooltip naming the battle, its battle points and each row's state ("Battle 3 · 35 points · Ultramarines: teams reach · Resilient: out of reach"). D is the defeat-all potential depth. In the details, above the map, a line SHALL read "Falls behind at battle F" with "· no unit for O1, O2" when objectives are uncovered, or "Roster can reach every battle" when there is no falls-behind battle.

While the roster or estimates load the reach line SHALL show a skeleton; when the potential is unavailable it SHALL read "Roster potential needs clear estimates" and open nothing.

#### Scenario: Map on the worked example

- **GIVEN** the worked example and one saved Alpha team Melee (Calgar, Titus, Apothecary, covering Ultramarines and Melee, depth 5)
- **WHEN** the Alpha Lane overview renders and the user opens the reach line
- **THEN** the line reads "Roster potential: up to battle 6", and the details open with "1,386 of 8,745 points left", the legend, and "Falls behind at battle 7 · no unit for Resilient, Piercing"
- **AND** battle 1's defeat-all and Ultramarines cells are Cleared and its Melee cell is Teams reach; battles 2 to 5 have Ultramarines and Melee as Teams reach and Max 2 Hits as Roster can reach; battle 6 has defeat-all and Ultramarines as Roster can reach and Melee as Out of reach; every cell from battle 7 on, and every Resilient and Piercing cell, is Out of reach

#### Scenario: Desktop layout

- **WHEN** the user opens the reach line at or above 768px
- **THEN** a popover shows the points left and the legend, then the reach lines and the map with all 18 columns visible, and hovering a column shows its tooltip

#### Scenario: Mobile layout

- **WHEN** the user taps the reach line below 768px
- **THEN** a bottom sheet opens with the points left and the legend, then the reach lines and a table of every battle (number, points and each row's state), and the lane card shows no map
