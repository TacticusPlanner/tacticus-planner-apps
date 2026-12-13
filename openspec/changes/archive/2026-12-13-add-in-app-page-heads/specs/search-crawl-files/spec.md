## ADDED Requirements

### Requirement: The app keeps each page's title, canonical link and robots meta

After the app mounts and on every client-side navigation, the document SHALL carry the page's own title (an entity page's title names the entity like its build-time page, translated), a canonical link to the current path on `VITE_SITE_URL` without the query string, and a robots meta. The not-found page and a missing character or Machine of War SHALL be titled "Page not found" and carry `noindex`.

#### Scenario: A character page after the app mounts

- **WHEN** a browser opens `/library/characters/ultraTigurius`
- **THEN** the title is "Tigurius (Ultramarines): stats, abilities and rank-up materials | Tacticus Planner" and the canonical link names that path

#### Scenario: A missing character

- **WHEN** a browser opens `/library/characters/notACharacter`
- **THEN** the title is "Page not found | Tacticus Planner" and the robots meta says `noindex`

### Requirement: Character pages link to their faction mates

A character page SHALL end with links to up to 12 other characters of its faction, sorted by name.

#### Scenario: Links to faction mates

- **WHEN** a visitor opens an Ultramarines character's page
- **THEN** it lists links to other Ultramarines characters' pages and not to itself
