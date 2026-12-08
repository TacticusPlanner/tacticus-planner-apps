## MODIFIED Requirements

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
with a dice icon and its rate; when the battle also guarantees that item, as Elite battles do, its amount with the
chance of one more, "1 Item +33%"; else its first reward that is not gold with its amount; else "Gold only"), its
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
- **THEN** the row reads "1 <upgrade>" with "+33%" by the dice icon

#### Scenario: A battle with many enemy types

- **WHEN** a battle fields 6 enemy types
- **THEN** its row shows the first 3 portraits and "+3"

#### Scenario: An unknown campaign returns to the list

- **WHEN** a user opens `/library/campaigns/campaign9`
- **THEN** the URL becomes `/library/campaigns` and the list is shown

### Requirement: A battle opens its enemies and their stats

Activating a battle row SHALL open the shared campaign battle dialog for that battle (a centered dialog on desktop,
a details sheet on mobile), titled with the battle's full location name, showing Previous battle / Next battle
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
