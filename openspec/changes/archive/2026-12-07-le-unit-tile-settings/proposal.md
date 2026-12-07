## Why

The Legendary Event Teams page is much harder to read than V1 (apps#678, UserJot "Simple cards option on the LRE
Teams page"): every unit chip shows its name and ability levels, and the only option, Rank shading, is kept per
browser. V1 let players pick what each unit tile shows ("Unit tile view"). V2 should offer the same, follow the
account across devices, and carry the V1 choice over on import.

## What Changes

- A **Unit tiles** section in the Legendary Event settings dialog: one switch per tile part (Portrait, Name,
  Rarity, Rank, Rank shading, Active ability, Passive ability, Healer / Mechanic, Relic), with a live preview chip.
  Each switch saves at once to the account (the API's `legendaryEventTileHidden` setting, a field of its own beside the shared preferences). A tile always keeps
  its portrait or its name.
- Every Legendary Event unit chip follows it: the Event board, team cards, the team picker, token cards, and now
  also the plan wizard's Teams step and the team suggestions dialog, which switch from bare portraits to the chip.
- The chip can show the unit's equipped relic (new) and hides each part the view hides.
- Rank shading moves from a per-browser switch on the Event board into the Unit tiles settings.
- The V1 import's Legendary Event teams part says it also brings the unit tile view (the API copies it).

Companion API change: `le-unit-tile-settings` in `tacticus-planner-api` (the `legendaryEventTileHidden` setting and the V1 import).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-events-hub`: unit tile view replaces the per-browser Rank shading setting.

## Impact

- `entities/legendary-event` (tile view context, chip), `features/legendary-event-plan` (settings mapping,
  provider, settings section, suggestions dialog), `pages/legendary-events` (layout provider, Event board, wizard
  Teams step), `shared/equipment` (`ItemIcon` at `icon` size), locales (en, de, es, fr).
- API types pulled from the API change.
