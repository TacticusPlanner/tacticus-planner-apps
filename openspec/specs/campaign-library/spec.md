# campaign-library Specification

## Purpose

Let players browse every campaign and campaign event in the Library, battle by battle, with what each battle drops and the enemies it fields, and open any battle to see the enemies' levels and stats.

## Requirements

### Requirement: The Library lists every campaign at each tier

The public Library SHALL have a Campaigns collection at `/library/campaigns`, available signed out, built from the
`campaign-definitions` and `campaign-battles` datasets. It SHALL list one card per campaign group and tier that has
battles: first a **Standing campaigns** section (never "Campaigns", which is the page title) with the standing campaigns by storyline, each as Standard, Elite, Mirror and
Mirror Elite, then a **Campaign events** section with each event as Standard then Extremis. Each card SHALL show the
campaign's icon, its name with its tier, and its number of battles, and SHALL link to the campaign's page. Campaign
icons SHALL sit in a box wide enough for the winged Elite and Extremis icons, so every icon fills the same height. A group the
app cannot name SHALL be left out. While the datasets load the page SHALL show skeleton blocks in the shape of the cards (or of a campaign's header and rows), a failed read SHALL
offer Retry, and with no campaigns it SHALL say none are available.

#### Scenario: The list shows campaigns then campaign events

- **WHEN** a user opens `/library/campaigns`
- **THEN** the Standing campaigns section lists Indomitus, Indomitus Elite, Indomitus Mirror and Indomitus Mirror Elite before
  the next storyline, and the Campaign events section lists each event's Standard card before its Extremis card

#### Scenario: A card opens the campaign

- **WHEN** a user activates the Indomitus Mirror Elite card
- **THEN** the URL becomes `/library/campaigns/eliteMirror1`

### Requirement: A campaign's page lists its battles in play order

A campaign's page SHALL be at `/library/campaigns/{slug}`, where the slug is the group id for a standing campaign
(`campaign1`, `eliteMirror2`) and the group id and lower-case tier for a campaign event
(`eventCampaign4-extremis`). It SHALL start with the shared Library top bar (back to Campaigns, the breadcrumb on
desktop, Previous / Next with "N of M" in the list's order), then the campaign's icon, name with tier, battle count,
the energy its battles cost ("6 energy per battle", the cost most of them share) and allowed factions, then one row
per battle in the game's order, a challenge battle after the battle that opens it. Each row SHALL show the battle's
number in the frame the game's campaign map draws ("13", "13B" for a challenge battle; round, round with laurels and
the boss's portrait for a battle with a `boss`, the spiky elite ring on Elite, Mirror Elite and Extremis battles, the
ring with wings for an elite boss, and the ring in red for a challenge battle), what it drops (the item it can drop
with a dice icon and its rate; when the battle also guarantees that item, as Elite battles do, its amount on the
item's icon ("×1") and "33% for +1" by the dice icon, with the tooltip "1 guaranteed, 33% chance of one more"; else
its first reward that is not gold with its amount on its icon ("×15"); else "Gold only"), its
energy only when it differs from the header's, then a portrait for each of its first 3 enemy entries with "×N" (also
"×1"), then "+N" for the rest (all of them when only one more would be hidden), then its enemy power and its unit
slots, each a game icon and a number in a fixed-width column at the end of the row, named by a tooltip and for
screen readers ("Enemy power 1,234", "5 unit slots"). A slug the catalog does not have SHALL go back to
`/library/campaigns`.

#### Scenario: A battle row shows what it drops and who fights

- **WHEN** a user opens `/library/campaigns/campaign1`
- **THEN** the header reads "6 energy per battle", and the first row shows battle 1's node, its shard drop and
  amount, its enemies' portraits with "×3", its enemy power and its unit slots, and no energy

#### Scenario: A battle that costs other energy

- **WHEN** a battle of the campaign costs 3 energy where the others cost 6
- **THEN** its row shows "3" with the energy icon

#### Scenario: A boss battle

- **WHEN** a battle of a Standard campaign has a `boss`
- **THEN** its node is the round frame with laurels and the boss's portrait under the number

#### Scenario: An Elite battle shows its guaranteed drop

- **WHEN** a user opens an Elite campaign whose first battle guarantees one upgrade and can drop one more at 33%
- **THEN** the row shows the upgrade's icon with "×1", its name, and "33% for +1" by the dice icon

#### Scenario: A battle with many enemy types

- **WHEN** a battle fields 6 enemy types
- **THEN** its row shows the first 3 portraits and "+3"

#### Scenario: An unknown campaign returns to the list

- **WHEN** a user opens `/library/campaigns/campaign9`
- **THEN** the URL becomes `/library/campaigns` and the list is shown

### Requirement: A battle opens its enemies and their stats

Activating a battle row SHALL open the shared campaign battle dialog for that battle (a centered dialog on desktop,
full screen on a phone), titled with the battle's full location name, showing Previous battle / Next battle
buttons around "N of M" (the battle's place in the campaign; a button is disabled at either end), its energy, unit
slots, enemy power and each enemy with its level and stats. The open battle SHALL be the `battle` query parameter
(`/library/campaigns/campaign1?battle=I01`), so a link opens the page with that battle open. Opening, stepping and
closing the dialog SHALL replace the history entry rather than add one, and closing it SHALL remove the parameter. A
`battle` that is not one of the campaign's battles SHALL open nothing.

#### Scenario: Opening and closing a battle

- **WHEN** a user activates the row of battle I01 on `/library/campaigns/campaign1`, then closes the dialog
- **THEN** the URL is `/library/campaigns/campaign1?battle=I01` with the dialog showing the battle's enemies, and
  after closing it is `/library/campaigns/campaign1`

#### Scenario: Stepping to the next battle

- **WHEN** battle I01 is open and the user activates Next battle
- **THEN** the URL is `/library/campaigns/campaign1?battle=I02`, the dialog shows "2 of N", and Previous battle is
  enabled

### Requirement: The Campaigns pages have an onboarding tour

The Campaigns list SHALL register a tour step for the list, and a campaign's page SHALL register steps for its
header and its battles, on desktop and mobile.

#### Scenario: Touring a campaign's page

- **WHEN** a user starts the tour on a campaign's page
- **THEN** it covers the campaign header and then the battle list

### Requirement: Campaign event battles are grouped by rarity cap

A campaign event's page SHALL group its battles under a heading with the rarity icon and "Units up to {rarity}"
wherever the battles' `rarityCap` changes (Common to Rare on Standard, Epic to Mythic on Extremis). A storyline
campaign, and battles without a `rarityCap`, SHALL show no heading.

#### Scenario: A campaign event is split by rarity cap

- **WHEN** a user opens a Standard campaign event whose first battles cap units at Common and later ones at Uncommon
- **THEN** the battles appear under "Units up to Common" and then "Units up to Uncommon"

#### Scenario: A storyline campaign has no rarity headings

- **WHEN** a user opens `/library/campaigns/campaign1`
- **THEN** its battles show no rarity-cap heading

### Requirement: The Library top bar keeps one row on a phone

On a phone, the Library detail top bar (back, Previous, "N of M", Next) SHALL stay on one row: the back label
truncates and the position never wraps.

#### Scenario: A two-digit position on a phone

- **WHEN** a user on a phone opens the 14th of 30 campaigns
- **THEN** back, Previous, "14 of 30" and Next sit on one row

### Requirement: On a phone the battle dialog shows the map and steps from its footer

On a phone the campaign battle dialog SHALL show the battle map without a button to reveal it, and SHALL place
Previous battle / Next battle and "N of M" in its footer. On desktop they stay at the top of the dialog.

#### Scenario: A phone shows the map and the stepper in the footer

- **WHEN** a user on a phone opens a battle from a campaign page
- **THEN** the dialog fills the screen, the map is shown, and Previous battle / Next battle are in its footer

### Requirement: The battle dialog explains its stats

The battle dialog's energy, unit slots and enemy power SHALL each be a hint naming the stat and explaining it,
opened by hover with a mouse and by tap on touch.

#### Scenario: Tapping enemy power

- **WHEN** a user on a phone taps the enemy power in the battle dialog
- **THEN** a popover reads "Enemy power" and explains that the team should be stronger than it

### Requirement: The battle dialog lists the battle's rewards

The battle dialog SHALL list the battle's every-win rewards, each with its amount, its drop rate ("Guaranteed",
"Guaranteed, 33% for +1" or a percent) and the item pieces it yields per energy spent (with "N energy each" when below
one), followed by its one-time rewards with their condition (first win with N medals, a milestone). The drop rate
and per-energy headers SHALL be hints that explain them. Hosts that open the dialog SHALL not load reward data until
it is open.

#### Scenario: An Elite battle's rewards

- **WHEN** a user opens an Elite battle costing 10 energy that guarantees one upgrade and can drop one more at 33%
- **THEN** the rewards show the upgrade with "Guaranteed, 33% for +1" and its pieces per energy, followed by its
  first-win medal rewards
