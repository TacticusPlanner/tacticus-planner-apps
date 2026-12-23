## MODIFIED Requirements

### Requirement: Phone Home taps and carousel scrolls are declared events

The client SHALL report `home_item_tapped` when a user taps an item on the phone Home, with its section (`search`, `quickLink`, `rightNow`, `event`, `guild`, `legendaryEvent` or `nextLegendaryEvent`), its target (the opened page's route pattern, or the item's kind such as a token's mode or an event's type; never ids, names or free text) and its zero-based position in its section. It SHALL report `home_carousel_scrolled` once per Home visit for each carousel (`quickLinks`, `events`) the user scrolls sideways. Neither SHALL carry anything else.

#### Scenario: Tapping a quick link

- **WHEN** an identified user taps the third quick link on the phone Home
- **THEN** `home_item_tapped` is reported with section `quickLink`, the link's route as target and position 2

#### Scenario: Scrolling the events carousel

- **WHEN** an identified user scrolls the Events carousel twice in one visit
- **THEN** `home_carousel_scrolled` is reported once, with carousel `events`
