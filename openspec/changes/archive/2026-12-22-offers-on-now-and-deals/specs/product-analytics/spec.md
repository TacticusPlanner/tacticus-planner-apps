## ADDED Requirements

### Requirement: Library offers usage is a declared event

The client SHALL report `library_offer_details_opened` when a user opens an offer's details, with the prices shown (`list` or `forYou`), the kind of its event (`none` when no event sells it) and its verdict when it has one; `library_offers_filter_set` when a user sets a filter, with which one (`event`, `category`, `reward` or `unit`); and `library_offers_prices_changed` when a user switches Prices, with the new choice. None SHALL carry an offer's id, a filter's value or player data.

#### Scenario: Opening a battle pass

- **WHEN** an identified user opens a battle pass's details with For you prices and a Great verdict
- **THEN** `library_offer_details_opened` is reported with prices `forYou`, event kind `battlePass` and verdict `great`

#### Scenario: Clearing a filter

- **WHEN** the user sets a filter back to All
- **THEN** no `library_offers_filter_set` is reported
