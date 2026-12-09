## MODIFIED Requirements

### Requirement: The header names the featured hero and the lineup rules

The header SHALL show the featured hero's portrait and localized name, whether the player owns them and their current shards (from synced player data), the allowed factions and the enemy factions as two shared allowed-factions chips side by side in one row (each with its word, "Allowed" and "Enemies", on a phone too, and every faction named in its hint), the event window and the countdown. An info hint beside the name ("Lineup rule"; tooltip on hover, popover on tap) SHALL state that the featured hero must be deployed in every battle and plays at the tier's rarity cap with +20% health, armour and damage. An unresolved hero id SHALL show the raw id with no portrait.

#### Scenario: Nubari not owned

- **GIVEN** the player does not own `astarEradicator` and has 12 of its shards
- **THEN** the header shows Nubari, "Not owned · 12 shards", allowed factions Adeptus Astartes, Ultramarines, Sisterhood and Blood Angels, and enemy faction Black Legion

### Requirement: Battles are listed by tier in play order

The battle list SHALL group the 17 battles under their tier (Common, Uncommon, Rare, Epic, Legendary, Mythic, in that order), each battle in `number` order. Each row SHALL follow the Library campaign rows: the battle number in the game's node frame, the drop's material icon with the dice icon and its rate per win, the objective chips as icons with their scores (each a hint with the full objective), the enemies (pickups apart) as portraits with "×N", at `portrait-sm` (`portrait-xs` on a phone), the first 3 enemy types and "+N more" counting the other types (all of them when only one more would be hidden), the deploy slots with the deploy icon in a fixed end column, then the verdict and the battle's points and maximum, with a "perfect" mark when they are equal. A row SHALL be named by an sr-only "Battle N" followed by its content (no `aria-label` that hides it), and the selected row SHALL be `border-primary bg-primary/10`. Every tier SHALL stay open on both layouts. Each tier heading SHALL show "All perfect" when every battle in it is at its maximum, else "N to improve", and the tier's points and maximum.

#### Scenario: Nubari Common tier

- **GIVEN** no score entered
- **THEN** the Common heading shows "3 to improve" and "0 / 1,600", and battle 1's row shows "0 / 600" with 3 slots and two objective chips

### Requirement: Desktop and mobile layouts

Both layouts SHALL read header, summary, battles, goal drops, attempts, rewards. On desktop (768px and up) the header SHALL sit above two columns: that sequence on the left, and the selected battle's detail on the right, with battle 1 selected by default (or the first battle in the points-left list once any score is entered). The right column SHALL stay in view (sticky under the top bar) and scroll on its own, so picking any battle shows its detail. On mobile the page SHALL be one column, with every tier's battles shown; selecting a battle SHALL open it full screen, titled "Battle N · Tier" with its node frame, with the detail in the body and Previous / Next with "N of 17" in the footer.

#### Scenario: Desktop low battle

- **GIVEN** a 1440px viewport scrolled to battle 16
- **WHEN** the player picks battle 16
- **THEN** battle 16's detail is in view

#### Scenario: Mobile score entry

- **GIVEN** a 420px viewport
- **WHEN** the player taps battle 4
- **THEN** a full-screen view opens titled "Battle 4 · Uncommon" with battle 4's detail and score inputs, and Next opens battle 5

### Requirement: Quest tab copy and tour

All Quest tab copy SHALL be localized in en, de, es and fr in a new `quest` namespace. The tab SHALL have a tour (`quest-page.tutorial.tsx`, registered through `useTourPageSteps`) with steps for the header, a battle's score inputs, the summary and the battle detail, with mobile steps in the page's order and the battles step pointing at the first tier.

#### Scenario: Tour on mobile

- **WHEN** the tour runs at 420px
- **THEN** every step targets a rendered element
