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
desktop, Previous / Next with "N of M" in the list's order), then the campaign's icon, name with tier, battle count
and allowed factions, then one row per battle in the game's order, a challenge battle after the battle that opens
it. Each row SHALL show the battle's number ("Battle 12", "Battle 3B" for a challenge battle), what it drops (the
item it can drop with its chance; when the battle also guarantees that item, as Elite battles do, its amount with the
chance of one more, "1 Item (+33%)"; else its first reward that is not gold with its amount; else "Gold only"), its
energy cost, unit slots, enemy power ("1,234 enemy power") and a portrait for each of its first 3 enemy entries with
"×N" when more than one fights, then "+N" for the rest (all of them when only one more would be hidden). A slug the catalog does not have SHALL go back to `/library/campaigns`.

#### Scenario: A battle row shows what it drops and who fights

- **WHEN** a user opens `/library/campaigns/campaign1`
- **THEN** the first row reads "Battle 1" with its shard drop and amount, its energy, unit slots and enemy power, and
  the enemies' portraits

#### Scenario: An Elite battle shows its guaranteed drop

- **WHEN** a user opens an Elite campaign whose first battle guarantees one upgrade and can drop one more at 33%
- **THEN** the row reads "1 <upgrade> (+33%)", not "<upgrade> (33%)"

#### Scenario: A battle with many enemy types

- **WHEN** a battle fields 6 enemy types
- **THEN** its row shows the first 3 portraits and "+3"

#### Scenario: An unknown campaign returns to the list

- **WHEN** a user opens `/library/campaigns/campaign9`
- **THEN** the URL becomes `/library/campaigns` and the list is shown

### Requirement: A battle opens its enemies and their stats

Activating a battle row SHALL open the shared campaign battle dialog for that battle (a centered dialog on desktop,
a details sheet on mobile), titled with the battle's full location name, showing its energy, unit slots, enemy power
and each enemy with its level and stats. The open battle SHALL be the `battle` query parameter
(`/library/campaigns/campaign1?battle=I01`), so a link opens the page with that battle open. Opening and closing the
dialog SHALL replace the history entry rather than add one, and closing it SHALL remove the parameter. A `battle`
that is not one of the campaign's battles SHALL open nothing.

#### Scenario: Opening and closing a battle

- **WHEN** a user activates the row of battle I01 on `/library/campaigns/campaign1`, then closes the dialog
- **THEN** the URL is `/library/campaigns/campaign1?battle=I01` with the dialog showing the battle's enemies, and
  after closing it is `/library/campaigns/campaign1`

### Requirement: The Campaigns pages have an onboarding tour

The Campaigns list SHALL register a tour step for the list, and a campaign's page SHALL register steps for its
header and its battles, on desktop and mobile.

#### Scenario: Touring a campaign's page

- **WHEN** a user starts the tour on a campaign's page
- **THEN** it covers the campaign header and then the battle list
