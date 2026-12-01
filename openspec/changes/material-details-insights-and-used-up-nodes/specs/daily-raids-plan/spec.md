## MODIFIED Requirements

### Requirement: Material details list every source

The material details (Plan > Schedule cells, and the material icons of Dailies > Raids and Home's Daily raids, see `daily-raids-today` "Material icons open their details") SHALL list, for an upgrade material or character shards, under "Also available from", the resource's other catalog sources in three separately labelled groups, each omitted when empty:

- "Campaigns": standing-campaign nodes that drop it,
- "Campaign events": campaign-event nodes that drop it,
- "Shops": shops that sell it, each with its cheapest listing (quantity and price in the shop's currency).

Campaign and campaign-event groups SHALL exclude nodes the details' day already raids for it. They SHALL list nodes the plan could raid first; then, on today's details, the nodes the plan could raid that have no real attempts left today, muted and marked "Used up today", so a material whose every node is raided out still shows where it drops; then nodes the plan cannot use (campaign not unlocked or progressed far enough, campaign event not running or reached, or a Raids Filter excludes it), each marked with a lock icon labelled "Locked". A locked node SHALL show how far away it is, as Goals' "Unlocks at" does: "N battles to go" counting the campaigns that must be cleared first ("not started, N battles to go" on a track with no progress), or "during the campaign event" for a campaign-event node, with any other blocker (Power Level, missing core heroes, a campaign to clear first) on its own line beneath. Locked nodes SHALL be ordered closest first, as "Unlocks at" orders them; a locked node "Unlocks at" doesn't list (one a Raids Filter excludes) follows them in catalog order with no distance.

Every list in the details (Raids and each source group) SHALL show four entries, then a "Show N more" link button (N the hidden count) that expands the list in place, becoming "Show fewer" (with `aria-expanded`). The sources and distances SHALL be computed only while the details are open. The whole "Also available from" section SHALL be omitted when every group is empty.

#### Scenario: Grouped sources

- **GIVEN** an upgrade cell scheduled on Indomitus Elite 1, whose material also drops at a campaign-event node the player hasn't reached and is sold in the Arena shop
- **WHEN** the user opens the cell's details
- **THEN** "Also available from" shows a "Campaign events" group with that node, a "Locked" icon and "during the campaign event", and a "Shops" group with the Arena shop and its price; there is no "Campaigns" group and Indomitus Elite 1 is not repeated

#### Scenario: Locked nodes closest first

- **GIVEN** a material that drops at 6 locked standing-campaign nodes, the closest 3 battles away and the next 20 battles away behind Power Level 50
- **WHEN** the user opens its details
- **THEN** the Campaigns group lists the 3-battles node first with "3 battles to go", then the 20-battles node with "Reach Power Level 50 (you're at 40)" beneath it, then two more, and "Show 2 more" reveals the last two

#### Scenario: Nodes used up today

- **GIVEN** a material that drops at two standing-campaign nodes, both raided to 0 attempts left today, and at one locked node
- **WHEN** the player opens its details from Dailies > Raids
- **THEN** the Campaigns group lists both used-up nodes, muted with "Used up today", then the locked node

#### Scenario: Shard cell

- **GIVEN** a shard cell for a character whose shards also drop at an unraided campaign node and are sold in a shop
- **WHEN** the user opens the cell's details
- **THEN** the same grouped sources are listed for that character's shards
