## ADDED Requirements

### Requirement: Synced figures are flagged while another event is live

While another Legendary Event is live, the event page (on every tab) and the plan wizard SHALL show an info note for an event that is upcoming and has a synced `lre-progress` entry. The note SHALL name the live event and say that the points, chests and targets may be wrong until it ends and the player syncs again. After that event ends the note SHALL stay, saying the figures were synced while it was live, until the player syncs again. It SHALL NOT be dismissable. It SHALL NOT show on the live event, on a finished event, without a synced entry, or when no event is live and none was live at the last sync.

Assumptions:

- While an event is live, the Tacticus API can return that event's progress for other events. The planner does not detect or correct the affected values.

#### Scenario: Looking ahead during a live event

- **GIVEN** Lysander's event is live and Uthar's is upcoming with a synced entry
- **WHEN** the user opens Uthar's page or its plan wizard
- **THEN** a note says Lysander's event is live and Uthar's figures may be wrong

#### Scenario: The live event ended since the last sync

- **GIVEN** the player last synced while Lysander's event was live, and it has since ended
- **WHEN** the user opens Uthar's page
- **THEN** a note says the figures were synced while Lysander's event was live, and it is gone after the next sync

#### Scenario: The live event itself

- **GIVEN** Lysander's event is live
- **WHEN** the user opens Lysander's page
- **THEN** the note does not show
