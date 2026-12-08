## MODIFIED Requirements

### Requirement: Library exposes canonical collection and entity routes

The application SHALL expose the public Library collections at
`/library/characters`, `/library/machines-of-war`, `/library/npcs`,
`/library/campaigns` and `/library/raid-bosses`. Each collection SHALL accept a selected stable entity
ID as its sole optional path segment, at
`/{collection}/{entityId}`. The former `/lookup` paths and the `character`
query parameter SHALL NOT be supported as canonical Library URLs.

#### Scenario: Character entity URL is opened directly

- **WHEN** a user opens `/library/characters/bellator?tab=abilities&rarity=legendary`
- **THEN** the Characters Library view selects `bellator` and retains `tab` and
  `rarity` as secondary state

#### Scenario: Each supported collection accepts an entity ID

- **WHEN** a user opens a valid entity URL under Characters, Machines of War,
  NPCs, Campaigns, or Raid Bosses
- **THEN** the corresponding Library view opens with the entity identified by
  that path segment selected

#### Scenario: Legacy Lookup URL is not canonical

- **WHEN** a user opens a former `/lookup/...` URL or a Library URL containing
  `character` as a query parameter
- **THEN** the application does not treat that legacy path or query parameter
  as the selected Library entity
