## MODIFIED Requirements

### Requirement: Run status is read from the synced progress chunk

The Run status section SHALL show, from the synced `lre-progress` entry whose `id` equals the event id: "Event N of 3" from `currentEventRun` (omitted when null); tokens `current/max` with "next token in …", counted down from the instant the chunk was observed plus `nextTokenInSeconds` and read as "next token ready" once that instant has passed (omitted when the bucket is null or full); `currentPoints`; `currentShards`; and the next points milestone: the first entry of the event's own `rewards.pointsMilestones` (from its `lres` record) whose `cumulativePoints` exceeds `currentPoints`, as "Milestone M · N points to go · +E currency", or "No milestones left" when no such entry exists or the event's record is unavailable. It SHALL show the run timing from the lifecycle. It SHALL NOT show when the player data was last synced, and SHALL NOT offer its own sync control. Rows and figures SHALL be labelled by icons rather than words, each icon carrying its word as alt text: points, chests, shards, blackstone and the event's currency, whose icon is the featured faction's Hero Release currency from the datamine (Adeptus Astartes, whose Oath has no Hero Release glyph, uses the Oath seal from the May 2026 seasonal event; a generic coin when the faction has none). A star target ("4 stars") SHALL show as the shared compact progression icon. Points and shards SHALL show as two tiles side by side, each with its synced number large and, with a forecast, "→ <end of run> +gain" under it, under one caption "Now → End of run R"; the card SHALL NOT show the currency in hand or the chests claimed as figures of their own (`currentCurrency` and `currentClaimedChestIndex`, read as a count of chests opened and -1 when the API omits the field, which reads as 0, capped at the chests the shards account for while the event unit is not in the synced roster, still feed the forecast and the Reward outlook). The currency the run earns and what is left after opening chests, and the note on goals counted from a linked project, SHALL sit in an "i" info popover by the caption. It SHALL carry the Inputs button (see `legendary-event-run-inputs`) and, on Overview, the Reward outlook (see `legendary-event-reward-projection`). With a synced entry the synced values and the current run's forecast share the tiles (see `legendary-event-run-forecast`), and Overview's outlook is the compact one. When the chunk has no entry for the event it SHALL show a "no synced progress for this event yet" body, the run timing, the Inputs button and the outlook computed from zero.

Assumptions:

- Each event carries its own reward ladder in `rewards`; ladders may differ between events. `pointsMilestones` is ordered by `cumulativePoints` ascending.
- Tokens and regeneration come from the sync, never computed locally.

#### Scenario: Populated run status

- **GIVEN** Lysander's synced entry has `currentEventRun` 1, tokens `{ current: 3, max: 12, nextTokenInSeconds: 5400 }`, `currentPoints` 3410, `currentCurrency` 120, `currentClaimedChestIndex` 4, `currentShards` 125, and the first milestone above 3,410 in Lysander's `rewards.pointsMilestones` is `{ milestone: 14, cumulativePoints: 3500, engramPayout: 60 }`
- **WHEN** the section renders
- **AND** the chunk was observed at the current instant
- **THEN** it shows "Event 1 of 3", "3/12 tokens, next in 1 hr 30 min", a points tile "3,410", a shards tile "125", and "Milestone 14 · 90 points to go · +60 currency", and no currency or chests figure

#### Scenario: Next-token countdown advances between syncs

- **GIVEN** the same entry, observed 2 hours before the current instant
- **WHEN** the section renders
- **THEN** it shows "3/12 tokens, next token ready"

#### Scenario: Event not in the synced chunk

- **GIVEN** the synced `lre-progress` array has no entry for `votanUthar`
- **WHEN** Uthar's run status renders
- **THEN** it shows the run timing, the "no synced progress for this event yet" body, the Inputs button and the outlook with a "No synced progress yet" note

#### Scenario: No last-synced age

- **GIVEN** the player-data manifest `syncedAt` is 25 minutes before now
- **WHEN** the section renders
- **THEN** it shows no sync time and no sync button inside the section

#### Scenario: End-of-run extras in the info popover

- **GIVEN** a synced Lysander entry and a project with goals targeting the event
- **WHEN** the user opens the "i" by the "Now → End of run" caption
- **THEN** the popover names the currency the run earns and what is left after the chests, and the goals counted with an Open project link, and the card itself shows only the points and shards tiles

#### Scenario: Adeptus Astartes currency is the Oath seal

- **GIVEN** Lysander's event, featuring the Adeptus Astartes
- **WHEN** the milestone line renders "+340" with the event's currency icon
- **THEN** the icon is the red Oath seal, not the Astartes Requisition scroll

#### Scenario: Ladder is per event

- **GIVEN** Uthar's ladder has 54 chests and Lysander's 60
- **WHEN** each event's run status renders
- **THEN** each card's milestone line and outlook read that event's own ladder
