## ADDED Requirements

### Requirement: Synced figures are flagged while another event is live

While another Legendary Event is live, or was live at the last sync, the event page (on every tab) and the plan wizard SHALL show an info note for an unfinished event that has a synced `lre-progress` entry. The last sync SHALL be the later of the last complete sync and the last download of the `lre-progress` chunk. While the other event is live, the note SHALL name it and say that the points, chests and targets may be wrong until it ends and the player syncs again. After it ends, the note SHALL say the figures were synced while it was live and may be wrong until the player syncs again. The note SHALL NOT be dismissable. It SHALL NOT show on an event during its own run when the last sync was made during that run, on a finished event, without a synced entry, or when no other event is live now or was live at the last sync.

Assumptions:

- While an event is live, the Tacticus API can return that event's progress for other events. The planner does not detect which values are affected and corrects only a chest count higher than the unit's shards account for (`legendary-event-reward-projection`), so the note still shows.

#### Scenario: Looking ahead during a live event

- **GIVEN** Lysander's event is live and Uthar's is upcoming with a synced entry
- **WHEN** the user opens Uthar's page or its plan wizard
- **THEN** a note says Lysander's event is live and Uthar's figures may be wrong

#### Scenario: The live event ended since the last sync

- **GIVEN** the player last synced while Lysander's event was live, and it has since ended
- **WHEN** the user opens Uthar's page
- **THEN** a note says the figures were synced while Lysander's event was live, and it is gone after the next sync

#### Scenario: The event's own run started after a sync during another event

- **GIVEN** the player last synced while Lysander's event was live, and Farsight's run has since started
- **WHEN** the user opens Farsight's page
- **THEN** a note says the figures were synced while Lysander's event was live

#### Scenario: The live event itself

- **GIVEN** Lysander's event is live and the player last synced during it
- **WHEN** the user opens Lysander's page
- **THEN** the note does not show
