# search-crawl-files Specification

## Purpose

Lets search engines and AI agents find and read the public pages of the client-rendered app: robots.txt, sitemap, llms.txt files and one HTML file per public page with its own head and a text summary, written after each deploy build from the game catalog.

## Requirements

### Requirement: A deployment serves robots.txt for its environment

Every deploy build SHALL write `robots.txt`. In production it SHALL allow every crawler, disallow the sign-in-only sections (`/home`, `/plan`, `/dailies`, `/legendary-events`, `/guild`, `/account`, `/setup`, `/my-game/`, `/redirect.html`) and players' shared roster links (`/shared/`) and name the sitemap at the deployment's `VITE_SITE_URL`. Any other environment SHALL disallow everything, and its responses SHALL carry `X-Robots-Tag: noindex, nofollow`.

#### Scenario: Production robots.txt

- **WHEN** a crawler fetches `/robots.txt` on production
- **THEN** it gets plain text allowing all crawlers, disallowing the sign-in-only sections and shared roster links, and naming `https://new.tacticusplanner.app/sitemap.xml`

#### Scenario: Staging stays out of indexes

- **WHEN** a crawler fetches any page on staging
- **THEN** `robots.txt` disallows everything and the response carries `X-Robots-Tag: noindex, nofollow`

### Requirement: Production serves a sitemap of its public pages

Production SHALL serve `sitemap.xml` listing the public pages: landing, privacy, terms, the Library lists, and each character, Machine of War, item, campaign and Guild Raid boss or prime page, using the app's own URL slugs. Individual NPC pages SHALL keep their own HTML file but stay out of the sitemap. The list SHALL come from the game catalog the deployment's API serves at build time.

#### Scenario: A new character appears in the sitemap

- **GIVEN** the catalog gains a character
- **WHEN** production is next deployed
- **THEN** `sitemap.xml` includes that character's Library page

### Requirement: Production serves llms.txt files for agents

Production SHALL serve `llms.txt` in the llmstxt.org format (summary, key pages, characters, Machines of War, links to the full data) and `llms-full.txt` with every character and Machine of War and its facts as plain text, built from the same catalog as the sitemap.

#### Scenario: An agent reads llms.txt

- **WHEN** a client fetches `/llms.txt` on production
- **THEN** it gets plain text starting with `# Tacticus Planner`, with links to the character pages and to `llms-full.txt`

### Requirement: Each public page has its own head

Each public page in the sitemap SHALL be served as its own HTML file with a unique title, a description, a canonical link to its path on `VITE_SITE_URL` (no query string), Open Graph and Twitter tags with the share image, and JSON-LD: `WebApplication` and `WebSite` on the landing page, `BreadcrumbList` (Library › list › entity) on entity pages.

#### Scenario: A crawler reads a character page head

- **WHEN** a client fetches `/library/characters/astarCyrus`
- **THEN** the HTML has the title "Cyrus (Adeptus Astartes): stats, abilities and rank-up materials | Tacticus Planner", a canonical link to that path and a `BreadcrumbList`

### Requirement: Each public page has a text summary without JavaScript

Inside the app root, after the boot screen, each public page SHALL carry a heading, the description and the entity's main facts, with catalog text escaped. The boot screen SHALL be hidden without JavaScript, and the app SHALL replace the summary when it mounts.

#### Scenario: A crawler without JavaScript reads the summary

- **WHEN** a client without JavaScript fetches `/library/characters/astarCyrus`
- **THEN** it reads a heading "Cyrus" with its faction, rarity, stats and traits, and no loading spinner

#### Scenario: A player loads the same page

- **WHEN** a browser with JavaScript opens the page
- **THEN** the app renders over the summary and no summary text remains

### Requirement: Missing crawl and data files are real 404s

A request for a `.txt`, `.xml`, `.json` or `.webmanifest` file that the deployment doesn't contain SHALL return 404, not the app's HTML. `.webmanifest` SHALL be served as `application/manifest+json`, `.txt` as `text/plain` and `.xml` as `application/xml`.

#### Scenario: A missing text file

- **WHEN** a client fetches `/does-not-exist.txt`
- **THEN** the response is 404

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
