## MODIFIED Requirements

### Requirement: Phone navigation taps are a declared event

The client SHALL report `mobile_nav_tapped` when a user taps a phone bottom bar slot (a section, Sync or Sign up), the More button, the header's page picker, Feedback, What's new or the account avatar, with the tap's target (`home`, `plan`, `dailies`, `legendaryEvents`, `library`, `myGame`, `createGoal`, `sync`, `signUp`, `menu`, `pagePicker`, `feedback`, `whatsNew` or `account`) and which phone navigation drew it (`nav_version` `v1`, `v2` or `v3`; this release sends `v3`). It SHALL carry nothing else.

#### Scenario: Syncing from today's bar

- **WHEN** an identified user taps the Sync button above the phone bar
- **THEN** `mobile_nav_tapped` is reported with target `sync` and nav version `v3`

#### Scenario: Opening the page picker

- **WHEN** an identified user taps the header's page picker
- **THEN** `mobile_nav_tapped` is reported with target `pagePicker` and nav version `v3`

## ADDED Requirements

### Requirement: Phone Home taps and carousel scrolls are declared events

The client SHALL report `home_item_tapped` when a user taps an item on the phone Home, with its section (`search`, `quickLink`, `rightNow`, `event`, `guild`, `legendaryEvent` or `nextLegendaryEvent`), its target (the opened page's route pattern, or the item's kind such as a token's mode or an event's type; never ids, names or free text) and its zero-based position in its section. It SHALL report `home_carousel_scrolled` once per Home visit for each carousel (`quickLinks`, `rightNow`, `events`) the user scrolls sideways. Neither SHALL carry anything else.

#### Scenario: Tapping a quick link

- **WHEN** an identified user taps the third quick link on the phone Home
- **THEN** `home_item_tapped` is reported with section `quickLink`, the link's route as target and position 2

#### Scenario: Scrolling the events carousel

- **WHEN** an identified user scrolls the Events carousel twice in one visit
- **THEN** `home_carousel_scrolled` is reported once, with carousel `events`
