## MODIFIED Requirements

### Requirement: The detail view shows field enemies and prime modifiers

For the selected entity at the viewed progression step, the detail view SHALL resolve a representative encounter (exact step match, else the nearest lower step, else any) and show its field enemies, with each `fieldNpcId` resolved to an npc name by fuzzy-matching the `npcs` catalog dataset on the faction abbreviation (falling back to a humanized token). It SHALL then show a modifier section:

- for a **boss**: a **Prime Modifiers** panel listing the primes fought alongside it in that encounter's set (its two `Crystal` encounters), each with its prime name and its modifier list;
- for a **prime**: a **Modifiers** panel listing its own modifiers.

Each modifier row SHALL show its activation threshold (`hpLost`, as a percentage) and its effect in the game's own words and the app's language (`Damage -15%`, `Arc Scourge -30% Damage`, `3x Hormagaunt removed from battle`). A modifier the game text does not cover SHALL show the ability's or target's name with the amount. It SHALL NOT show the data's own field names. Turning those definitions into concrete adjusted values is covered by the **detail view previews stats adjusted by active modifiers** requirement.

#### Scenario: Prime modifiers for a boss

- **WHEN** a boss is selected and its set has two `Crystal` prime encounters
- **THEN** the Prime Modifiers panel lists each prime by name with its modifiers, ordered by `hpLost`

#### Scenario: Modifier effect rendering

- **WHEN** a modifier is a `bossStatPctDecrease` of `dmg` by 15 and another is a `bossAbilityAllStatsPctDecrease` of `MassiveScythingTalons` by 15
- **THEN** the first reads "Damage -15%" and the second is the game's sentence about Massive Scything Talons dealing 15% less damage

#### Scenario: Entity with no encounter data

- **WHEN** the selected entity has no season encounter referencing it
- **THEN** the modifier section shows an explicit "no encounter data" state, not an empty gap
