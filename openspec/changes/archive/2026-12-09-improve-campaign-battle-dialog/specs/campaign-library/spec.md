## ADDED Requirements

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

## MODIFIED Requirements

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
