# ability-keyword-tooltips Specification

## Purpose

Defines which highlighted game terms in Library rules text can be looked up in place, what the explanation shows,
how it opens with a mouse, a keyboard and a finger, and how coverage is kept complete across game data updates.

## Requirements

### Requirement: Highlighted game terms are explained in place

In ability, relic, trait and mythic quest text on Library pages, a highlighted term the game describes SHALL be
marked with a dotted underline and SHALL show the term's name and the game's description on demand, without
navigation or a change of layout. The name SHALL be the game's name for the term where it has one, otherwise the term
as written in the text. Explained terms are status effects, hex effects, traits, rules terms (such as normal attack,
Overkill, healing, cooldown and pierce ratio), damage types, alliances, and the abilities the game text itself links
to a description. The description SHALL be in the active language, falling back to English.

#### Scenario: Status effect

- **WHEN** a visitor hovers over "Suppresses" in an ability's text
- **THEN** a popup headed "Suppressed" shows the game's description of Suppressed units

#### Scenario: Term the game links

- **WHEN** a visitor hovers over "Lifewards" in the ability text that grants it
- **THEN** the popup shows the game's description of Lifewards

#### Scenario: Another language

- **GIVEN** the app is in German
- **WHEN** a visitor opens a term's explanation
- **THEN** its name and description are the game's German text

### Requirement: Explanations carry resolved values

An explanation SHALL never show an unresolved placeholder. A damage type SHALL state its pierce ratio, and an
alliance SHALL list its factions, each with its icon before its name.

Assumptions:

- A damage type's pierce ratio is its `PiercingRatio` in the pinned game config (Flame 25, Physical 1).
- An alliance's factions are those the pinned game config assigns to it, leaving out factions that only group other
  factions' units.
- Shared effect values (Markerlight, Despoiled Ground) come from the pinned global values.

#### Scenario: Damage type

- **WHEN** a visitor opens the explanation of a "Flame Damage" term
- **THEN** it says 25% pierce ratio and that Flame sets the target hex on Fire

#### Scenario: Alliance

- **WHEN** a visitor opens the explanation of "Chaos"
- **THEN** it lists the Chaos factions, including Black Legion and Death Guard, and no Imperial or Xenos faction

### Requirement: Text that is not an explained term is unchanged

Plain stats, numbers outside a term, unit names and faction names SHALL keep their colour and icon, with no
underline and no popup, even when the game wraps a unit's name in a term's style. A highlighted term the game does
not describe SHALL do the same, so on these pages an underline always marks a term that opens. While the descriptions
are loading, or when they fail to load, all rules text SHALL stay readable with its colours and icons, with no
underline and no error shown.

#### Scenario: Plain stat

- **WHEN** an ability says "+20 Damage"
- **THEN** it has no underline and hovering it shows nothing

#### Scenario: Unit name in a term's style

- **WHEN** the text names the Forgefiend inside a "Machine of War" style, or "Ork Boyz" directly in a "Summon" style
- **THEN** the name has no underline and is not an explained term

#### Scenario: Descriptions fail to load

- **GIVEN** the request for the descriptions fails
- **WHEN** a unit page settles
- **THEN** its rules text is complete and readable, and no term is marked as explained

### Requirement: Explanations work with a mouse, a keyboard and a finger

Each explained term SHALL be reachable and operable by keyboard, and its explanation SHALL be announced as the
term's description by assistive technology. Escape SHALL close it. Highlighted terms inside an explanation SHALL keep
their colour and icon but SHALL NOT be underlined or interactive. An explanation SHALL open only when the visitor
points at, focuses or taps its term, never because a popup holding the term opened.

#### Scenario: Mouse

- **WHEN** a visitor moves the pointer onto a term and then away
- **THEN** the explanation opens and then closes

#### Scenario: Keyboard

- **WHEN** a visitor tabs to a term and presses Escape
- **THEN** the explanation opens on focus and closes on Escape

#### Scenario: Touch

- **WHEN** a visitor taps a term on a phone and then taps elsewhere
- **THEN** the explanation opens on the tap, stays open after the finger lifts, and closes on the second tap

#### Scenario: Term inside a trait's popup

- **WHEN** a visitor opens an NPC's Living Metal trait, whose text mentions a described term
- **THEN** only the trait's text shows, and the term's explanation opens when the visitor points at, tabs to or taps it

#### Scenario: Term inside an explanation

- **WHEN** the Suppressed explanation mentions Overwatching
- **THEN** "Overwatching" is coloured and cannot be focused, hovered open or tapped open

### Requirement: Term coverage is checked on every game data update

The descriptions SHALL be generated from the pinned game data in all four languages, with identical output on a
second run. The generator SHALL exit non-zero, naming the term, when the committed rules text highlights a term that
is neither described nor on its list of terms without a description, and when a listed term gains a description or is
no longer used. The apps test suite SHALL verify the same coverage on the committed files.

#### Scenario: Update adds an unknown term

- **GIVEN** a game update whose ability text highlights a new term with no matching description
- **WHEN** the generator runs
- **THEN** it names the term and exits non-zero until the term is matched or listed

#### Scenario: Re-running changes nothing

- **GIVEN** the generated files are committed
- **WHEN** the generator runs again on the same pin
- **THEN** no file changes and it exits 0
