## MODIFIED Requirements

### Requirement: Offense tracks the current war

Offense SHALL show a toolbar with the battlefield level, the zone and the defenders' rarity (see below) and Log attack as its filled action (it opens the Log attack dialog when the selection can be logged, else scrolls to and focuses the available units), then, in order: a summary strip (tokens used of the season's `maxAttempts`, units left per rarity, attacks won and lost, and Start new war: in a More war actions menu while tokens are left, a button once every token is used, so it is not taken for logging an attack), once the war has attacks the two newest with Attack again, Edit and Delete and an All attacks (N) button that scrolls to and focuses the log, the player's offense teams (teams with the `warOffense` mode, with All teams opening the Teams page and New team opening the team editor with War Offense picked; each card shows the core units and, after a divider, the flex units, the deployed ones dimmed) with those whose core units are all available first and blocked ones after with a reason naming every deployed core unit (three names, then "and N more"; a deployed flex unit does not block a team), the available units with search and Filters, and the attack log newest first with Attack again, Edit and Delete per attack. Delete SHALL ask for confirmation. Edit SHALL open the attack in the Log attack dialog, where the zone, rarity and lineup can change too, and save it with the attack's revision; when another device changed the attack first, the dialog SHALL keep the player's changes and say so, and saving again SHALL save over the attack as it now stands. Deployed units SHALL be the war's `deployedUnitIds`. Start new war SHALL ask for confirmation, then start a new war in the season the calendar names now (else the current one) at the current level when that season has it, keeping the old one in History, and SHALL clear the picked level and zone. On phones, once the level, zone and rarity are all picked, the toolbar SHALL fold them into one line ("Level 3 · Bunker · Epic") with a Change button that opens the fields again and Done that folds them. With no current war the page SHALL show the same layout with zero tokens used, and the first logged attack SHALL start the war.

#### Scenario: A blocked team says why

- **GIVEN** an offense team whose core includes a deployed character
- **WHEN** Offense renders
- **THEN** the team is listed after the ready teams with a reason naming that character

#### Scenario: Several deployed units

- **GIVEN** an offense team whose core includes two deployed characters
- **WHEN** Offense renders
- **THEN** the reason names both characters ("A and B already attacked")

#### Scenario: Start new war once the war looks finished

- **GIVEN** a war with every token used
- **WHEN** Offense renders
- **THEN** Start new war shows as a button on the summary, not in the More war actions menu

#### Scenario: Log attack with nothing picked

- **GIVEN** no units selected
- **WHEN** the user taps Log attack in the toolbar
- **THEN** the page scrolls to the available units, whose hint says to pick up to 5 characters and 1 Machine of War

### Requirement: Attacks are logged from a selection

The toolbar SHALL pick the attack target: a Battlefield level select (the season's played levels; picking a level other than the war's saves it over the war's revision, creating the war when there is none), a Zone select (the zone kinds of the war's season grouped by their tier at the war's level, each with its game picture and buff badge; copies of a kind, such as the three Frontlines, are one choice named without a number, as the game shows them, and send the first copy's id) and the defenders' rarity (one choice per distinct cap of the zone's slots, defaulting to the one last picked, else the highest; it needs a picked level and zone). The level and zone SHALL be picked once per war and kept on this device (local storage) for that war only: picks made in another war, or cleared by Start new war, read as not picked. The rarity SHALL be kept on this device across wars and dropped when the zone lacks it. The rarity SHALL cap the available units and the offense teams; with no rarity picked units show at their own progression. The available units SHALL have a name search and a Filters control (form size) whose panel starts with a Show locked units switch (off by default, so only owned units show; with no synced roster every unit shows and the switch is disabled) and a Show deployed switch, then the team picker's filter fields; its badge SHALL count every filter that differs from the Offense defaults, and Clear filters SHALL return to those defaults, keeping the search. The available units SHALL start with a hint: pick up to 5 characters and 1 Machine of War, then log the result. The characters SHALL show the first 30 on desktop and 12 on phones, then a Show all (N) button, and the expanded list SHALL end with Show less; a search or any filter SHALL show every match. Every Machine of War SHALL show. With Show deployed on, the deployed units SHALL show in a Deployed section below a divider, dimmed, not pickable, each flagged with the zone it attacked. Tapping units SHALL select them. A team's Select SHALL select its core units, then its flex units that have not attacked while the attack has room, and SHALL expand the characters list when it picks a character; at most 5 characters and 1 Machine of War can be selected, and once a kind is full its other tiles SHALL be blocked with a tooltip saying why ("5 characters picked"). While anything is selected a contextual bar SHALL show the picked units' portraits at the cap, the count, an amber Under cap (N) chip for units whose rank is at or below the rank cap of the rarity below the defenders' and a muted Over cap (N) chip for units whose rank is at or above the rank cap of the rarity above (Common Iron 1, Uncommon Bronze 1, Rare Silver 1, Epic Gold 1, Legendary Diamond 3, Mythic Adamantine 1; a Machine of War is judged by its ability levels: over when its lower ability reaches the ability cap of the rarity above, under when its higher ability is at or below the cap of the rarity below, with Common 8, Uncommon 17, Rare 26, Epic 35, Legendary 50 and Mythic 60), each listing its units in a hint with their rank (a Machine of War's ability levels), an amber "No Machine of War · N fit the cap" reminder when characters but no MoW are picked and owned undeployed MoWs that fit the cap exist ("N available", counting every free MoW, when none fits; it scrolls to the MoW list and does not block logging), Clear selection, Log with details, Lost and Won. Won and Lost SHALL log the attack at once with that result; Log with details SHALL open the Log attack dialog. On phones the bar SHALL hold only the portraits, then the count, Clear selection and Log attack, which opens the Log attack dialog (no cap chips, reminder, Won or Lost); it SHALL leave the back-to-top button's column free. All of these SHALL be disabled with a reason when the selection has no character, more than 5 characters, more than 1 MoW, a deployed unit, no tokens left, no level picked, or no zone picked. The Log attack dialog (a bottom sheet on phones) SHALL show a new attack's cap chips and Machine of War reminder for its lineup (the reminder opening Change lineup), and SHALL let the zone and rarity change (for a new attack the toolbar's zone and rarity change with them), the lineup at that cap, which Change lineup edits (removing units and adding owned characters and a Machine of War that no other attack of the war used, within 5 characters and 1 Machine of War and keeping at least one character; units already logged keep their logged progression, added ones take the roster's); a result (Won or Lost, with trophy and skull icons) that starts as Won for a new attack and can be cleared, and lineup units that, while a result is set, are tapped to mark them lost (the rows stay, disabled, with no result, so the dialog keeps its height); an optional note of at most 200 characters; and a collapsed optional Enemy details section that grows with its content, with an enemy lineup builder over every catalog character and MoW (rarity and rank each with their icons, offering nothing above the defenders' rarity or its rank cap, a new enemy starting at the defenders' rarity, its highest rank for that rarity and Killed; a character can be marked killed or left damaged, a MoW has no outcome), the zone buffs active, each explained in the game's words with its value at buff level 1 (one zone giving it) and its step per level when it grows (the attacked zone's own buff starts ticked; the list offers that buff, the ticked ones and the buffs other zones give beyond themselves, or every zone-given buff with no zone), and the map, picked by its board picture from the season's map pool, each board opening large with previous, next and Pick this map. Attack again on a logged attack SHALL pick its zone and rarity on the page and open the Log attack dialog when a team is picked, else go to the units with a banner naming the target (it can be cancelled); the next attack logged SHALL start its Enemy details from that attack's surviving enemy (characters not killed, with no outcome noted, the Machine of War, buffs and map) behind an on Same enemy as before switch, which off starts from nothing. After a lost attack with enemy details, a new attack at the same zone kind and rarity SHALL offer the same. Logging SHALL send the first slot of the zone holding the chosen rarity, the lineup with each unit's progression from the roster, the lost units and the trimmed note, then clear the selection and show the attack in the log. Each logged attack SHALL show its zone picture, zone and defenders' rarity, result, lineup with lost units greyed out, the enemy units and buffs (each explaining itself in a tooltip) when entered, the map when known, and the note. The Guild War token icon SHALL accompany every token count.

#### Scenario: Selection limit

- **GIVEN** 5 characters selected
- **WHEN** the user taps a sixth character
- **THEN** it is not selected, and its tile says "5 characters picked"

#### Scenario: A new war needs a level and zone

- **GIVEN** the player just started a new war
- **WHEN** they select a character
- **THEN** Won, Lost and Log with details are disabled with "Pick a battlefield level" until a level is picked, then "Pick a zone to attack" until a zone is picked

#### Scenario: Add a forgotten Machine of War

- **GIVEN** a logged attack with no Machine of War
- **WHEN** the user opens Edit, taps Change lineup, adds an owned Machine of War no other attack used and saves
- **THEN** the attack is saved with that Machine of War at its roster progression

#### Scenario: Over cap by rank

- **GIVEN** the defenders' rarity is Rare
- **WHEN** a Gold 1 character and a Silver 3 character are selected
- **THEN** an Over cap (1) chip shows for the Gold 1 character only

#### Scenario: Zone buff starts ticked

- **GIVEN** a zone whose own buff is Armoury
- **WHEN** the user opens Enemy details in Log with details
- **THEN** Armoury is ticked, and buffs other zones give only to themselves are not offered

#### Scenario: Quick log

- **GIVEN** a zone and rarity picked and a valid selection
- **WHEN** the user taps Won
- **THEN** the attack is logged as won at that zone and rarity, the selection clears and the attack leads the log

#### Scenario: Machine of War over cap by abilities

- **GIVEN** the defenders' rarity is Epic
- **WHEN** a Machine of War with abilities 50/52 is selected
- **THEN** an Over cap (1) chip shows, its hint naming the abilities and the Legendary level

#### Scenario: Clear filters keeps locked units hidden

- **GIVEN** Show locked units is on
- **WHEN** the user taps Clear filters
- **THEN** Show locked units is off, locked units are hidden and the Filters badge shows no count

#### Scenario: Attack again after a loss

- **GIVEN** a lost attack on Armoury at Epic with two enemy characters, one killed
- **WHEN** the user taps Attack again, picks a team and opens Log attack
- **THEN** the zone is Armoury, the rarity is Epic, and Same enemy as before is on with the surviving character noted
