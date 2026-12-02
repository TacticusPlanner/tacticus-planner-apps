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

### Requirement: Season, filters and player live in the URL and persist across pages

The page SHALL keep its view state in the query string, so a reload or a shared link reopens the same view. Because the nav links carry no query, opening another Guild Raid page from the nav SHALL keep the view the previous page had; a change on the same page, a reset to the defaults included, SHALL be taken as it is:

| Key             | Values                                                                           | Omitted means                       |
| --------------- | -------------------------------------------------------------------------------- | ----------------------------------- |
| `season`        | a stored season number                                                           | the newest stored season (`latest`) |
| `bosses`        | comma-separated `<bossId>:<Difficulty>` pairs, sorted by difficulty then boss id | the API's automatic pick            |
| `enc`           | `boss`, `primes`, `all`                                                          | `boss`                              |
| `dmg`           | `battle`, `bomb`, `all`                                                          | `battle`                            |
| `kills`         | `0`, `1`                                                                         | `0` (killing blows excluded)        |
| `hp`            | comma-separated guild player ids, the Damage hit list's Player filter            | every player                        |
| `ht`            | comma-separated encounter keys, the Damage hit list's Target filter              | every encounter                     |
| `hu`            | comma-separated hero and Machine of War ids, the Damage hit list's Team filter   | any team                            |
| `from`, `until` | ISO instants, the Damage hit list's Time filter                                  | no time limit                       |

Switching tabs SHALL keep every key the destination tab uses. An older link's `encounter=<key>` SHALL open as `ht=<key>`, and `player=<id>` as `hp=<id>`. Equal picks SHALL serialise to equal strings. The guild default is the API's automatic pick until Raid settings exists. A value the page cannot use (an unknown season, a malformed pair) SHALL be dropped from the URL, and the default applies.

#### Scenario: Pick survives a tab switch

- **GIVEN** a member on Damage who picked Legendary Magnus and Mythic Mortarion
- **WHEN** they switch to Leaderboard
- **THEN** the URL still carries `bosses=guildBossAvatarMagnus:Legendary,guildBossAvatarMortarion:Mythic`, and Leaderboard shows those two bosses only

#### Scenario: Reset

- **WHEN** a member with `enc=all&kills=1` presses Reset
- **THEN** `bosses`, `enc`, `dmg` and `kills` leave the URL and the automatic pick applies

## REMOVED Requirements

### Requirement: The player picker follows the level

**Reason**: The toolbar "Player" select only narrowed the Damage hit list in the browser, changed no figures and did nothing on Leaderboard or Loops, so it duplicated the hit list's Player filter (which takes several players) in a place that suggested more. Below Whole guild its locked "You" chip repeated what the access notice says.

**Migration**: Use the Damage hit list's Player filter. A link with `player=<id>` opens with that player in it. A per-player view belongs to the Slice 6 Performance page.
