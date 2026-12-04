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

### Requirement: The shell follows the app's page layout

The app shell's page header SHALL show the active page's nav label and description, with "Tour this page" and a "Settings" button that opens the pages' device-saved display settings (today "Highlight me"); the pages are switched from the Guild Raid nav group (desktop section menu, mobile section tabs), not from tabs inside the page. The shell's description is the page's only explanation line. Each page SHALL own a toolbar in the app's slots:

| Slot    | Holds                                                                                                                                                                                   |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find    | the Season select, then Filters (with its count badge)                                                                                                                                  |
| Actions | the freshness line ("Updated 5 min ago", exact time on hover) and, for a verified Leader or Co-Leader, a Refresh icon button that spins while running and then reads "Updated just now" |

Under the toolbar SHALL sit the filter summary line and the access notice (next requirement). On mobile the app's mobile header carries the title, the section tabs switch pages, and the toolbar wraps per the app's rules (Season with the freshness line, then Filters, each wrapping to its own row at phone width). Toolbar and overlays meet the app's 48px touch target.

#### Scenario: Refresh

- **GIVEN** a verified Leader
- **WHEN** they press Refresh
- **THEN** the guild's raid status refreshes, the icon spins until it ends, the summary and hits are read again, and the line reads "Updated just now"

#### Scenario: Member sees no refresh

- **WHEN** a Member opens the page
- **THEN** no Refresh button is shown

### Requirement: Access levels map to flags and copy

The caller's `callerRaidAccess` SHALL map to one level:

| `callerRaidAccess` | Level                      | Notice title             |
| ------------------ | -------------------------- | ------------------------ |
| `WholeGuild`       | Whole guild                | Whole guild              |
| `OwnAndAggregates` | Own hits and guild totals  | Your hits + guild totals |
| `GuildAggregates`  | Guild totals (unconfirmed) | Guild totals only        |
| `Own`              | Own hits only              | Your hits only           |
| `None`             | No access                  | No access                |

Every tab SHALL branch on flags derived from the level (`seesOthers`, `seesTotals`, `seesAverages`, `seesOwnHits`, `isUnconfirmed`, `noAccess`), and SHALL hide anything the level forbids even if a field arrives. Below Whole guild, another player's name SHALL read "Guildmate" unless the guild shows names (`privacy.showNames`, see `guild-raid-settings`), or the API leaves the player out. A top hit whose `units` is null SHALL show a locked "Team hidden" pill with the tooltip "Team hidden: fewer than N players used it", N being the guild's team minimum. The caller's rows SHALL carry a "You" chip and a blue tint, and their spread dots a ring, while "Highlight me" is on (the default). Turning it off SHALL drop all three, so a screenshot or a saved card can be shared without them; the choice is remembered on the device (`tp.guildRaid.highlightMe`). The access notice SHALL sit under the toolbar on every tab: a lock icon (none at Whole guild), the title, and a "What you can see" hint that opens the handout's ✓/✕ lines and footer for the level. Leaders see "Change access in Raid settings" as plain text until Raid settings exists.

#### Scenario: Member's card

- **GIVEN** a confirmed Member with the default levels
- **WHEN** they open "What you can see"
- **THEN** it reads "Your hits + guild totals" with ✓ Guild totals and averages, ✓ All your own hits, ✕ Other members' hits, ✕ Names on others' top hits, ✕ Teams fewer than 3 players used (the guild's defaults), and "Set by your guild's leaders in Raid settings."

### Requirement: Every tab handles the shared states

Each tab body SHALL show, while the header, tabs and toolbar stay:

| State                    | When                                           | Body                                                                                                                                            |
| ------------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                  | a read is in flight                            | a skeleton of the tab's own layout, `aria-busy`, never a spinner alone                                                                          |
| Load failure             | a read failed                                  | a red-bordered card "Couldn't load Season 114" with Retry; the season switcher stays usable                                                     |
| No season yet            | `latest` answers 404 `guildRaidSeasonNotFound` | a dashed card "No raid data yet", saying hits appear after the first raid refresh, and that Leaders and Co-Leaders can refresh from the toolbar |
| Empty filter             | the filter matches no hit                      | a dashed card "No hits match your filters" and Clear filters, which goes back to the guild's default filters                                    |
| No boss picked           | the pick is empty                              | "No bosses picked, so there's nothing to show." and Reset to default                                                                            |
| Waiting for confirmation | level is Guild totals (unconfirmed)            | a warning alert above the body; the body shows what the level allows                                                                            |
| Own hits only            | level is Own hits only                         | a dashed note that guild totals, best hits and other members' hits are hidden and averages are shown to compare                                 |
| No access                | level is No access                             | one centred notice with a lock icon; the toolbar keeps only the Season select                                                                   |

A player who left the guild SHALL keep their label with a "Former" chip in every table and chart.

#### Scenario: Unconfirmed member

- **GIVEN** a member whose claim is pending
- **WHEN** they open Damage
- **THEN** the warning alert reads "Waiting for a leader to confirm your account. You can see guild totals now; your own hits appear once you're confirmed." above the guild figures

## REMOVED Requirements

### Requirement: The player picker follows the level

**Reason**: The toolbar "Player" select only narrowed the Damage hit list in the browser, changed no figures and did nothing on Leaderboard or Loops, so it duplicated the hit list's Player filter (which takes several players) in a place that suggested more. Below Whole guild its locked "You" chip repeated what the access notice says.

**Migration**: Use the Damage hit list's Player filter. A link with `player=<id>` opens with that player in it. A per-player view belongs to the Slice 6 Performance page.
