## MODIFIED Requirements

### Requirement: The filter picks boss × rarity pairs

The Filters control SHALL be the shared `FiltersControl` in the toolbar's Find slot (form-width dialog on desktop, bottom sheet on mobile, changes applied as made, ghost "Clear filters" and "Done"), holding, in order:

1. "Bosses in the data": presets ("The loop", "Legendary + Mythic", "Clear"), then one row per rarity, the highest first, each holding a chip per set the season fought (the summary's `availableBosses`) in fight order. A chip leads with the set's position code (M1, L4: the rarity's initial and the 1-based set) over the boss's portrait and name. Activating a rarity's label toggles its row. "The loop" picks the five highest fought sets by rarity, then set; "Legendary + Mythic" every fought Legendary and Mythic set; "Clear" none. A pair the season never fought has no chip.
2. Encounters: Boss · Primes · Boss + primes, default Boss + primes.
3. Damage: Battle · Bomb · Battle + bombs.
4. Include killing blows: a switch, off by default.

A line under the toolbar SHALL read "loop bosses · boss and primes · battle hits · no killing blows" for the automatic default; a custom default names its rarities ("Legendary + Mythic bosses · …"). A non-default value SHALL show there as a removable chip: up to two picks by name, e.g. "Magnus (Legendary)", else "N picks". The Filters button SHALL carry a count badge of the four groups that differ from the default. Every set chip SHALL be a `role="checkbox"` button with `aria-checked` and a label such as "L4 · Riptide".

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
