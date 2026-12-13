## 1. Filters

- [x] 1.1 `UnitFilters` gains `ability1Min/Max` and `ability2Min/Max` (roster scope), counted once per range in the Progression section.
- [x] 1.2 URL parameters with 1-60 validation and backwards-range swap; catalog scope does not read them.
- [x] 1.3 `abilityLevelMatcher` and Collection's row matcher: only owned units, both ranges together; ignored without a roster.

## 2. Filters panel

- [x] 2.1 Two range fields in Progression (searchable 1-60 selects), labelled per unit kind, disabled with the synced-roster note.
- [x] 2.2 Strings in en/de/fr/es, ability badge filter icon.

## 3. Tests

- [x] 3.1 Section counts, offered fields, URL parsing, Collection matching and the panel's controls, labels and disabled state.
