## MODIFIED Requirements

### Requirement: The Quest tab shows the running, claimable or next quest

The tab SHALL select a calendar occurrence whose definition `type` is `Quest`, in this order (UTC, `startUtc` inclusive, `endUtc` exclusive):

1. **Running**: now is inside the window.
2. **Claim window**: now is at or after `endUtc` and before `endUtc` plus the definition's `rewardsClaimWindowHours`.
3. **Preview**: the next upcoming occurrence, labelled as a preview with a "starts in" countdown.

With none of these, it SHALL open the quest of the occurrence that ended last in the whole calendar read-only (even when that hero also has a run further ahead), as a browsed quest, saying "Next quest not announced yet. Showing the last quest, read-only." With no past occurrence either, it SHALL show the empty state "No Quest Event is running or scheduled" and still offer the quest picker. Several candidates at one step SHALL resolve to the latest `startUtc`, then the lowest occurrence id.

#### Scenario: Nubari running

- **GIVEN** the occurrence `occ-2026-10-21-quest-nubari-vs-black-legion`, 2026-10-21T00:00Z to 2026-10-24T00:00Z
- **WHEN** the time is 2026-10-23T18:00Z
- **THEN** the tab shows Nubari's quest with "ends in 6h", and no preview label

#### Scenario: Claim window

- **WHEN** the time is 2026-10-24T10:00Z
- **THEN** the tab still shows Nubari's quest, with the warning "Battles are closed. Claim your rewards: 14h left"

#### Scenario: Preview

- **WHEN** the time is 2026-10-25T00:00Z
- **THEN** the tab shows Kîmm's quest (2026-11-11) labelled as a preview with "starts in 17d", and the tracker is read-only

#### Scenario: Nothing announced

- **GIVEN** the calendar's last quest was Nubari's and none is running, claimable or upcoming
- **THEN** the tab shows Nubari's battles read-only with "Next quest not announced yet"

#### Scenario: Calendar loading and failure

- **WHEN** the calendar is loading
- **THEN** the tab shows a skeleton
- **WHEN** the calendar fails to load
- **THEN** the tab shows the shared load-error state with Retry, not the empty state

### Requirement: A picker browses every quest in the catalog

The tab SHALL offer a quest picker listing every `quest-events` record by its featured hero's portrait and localized name, in calendar order: each hero's running run, else its nearest upcoming run, else its latest past run, by start date, with that run's dates, and a "Live" mark on the running quest and a "Next" mark on the first upcoming one when it starts within the 120 days the tab looks ahead for its preview, so the picker never marks a run "Next" while the tab says none is announced. Heroes without a calendar run SHALL come last. The picker SHALL default to the selected occurrence's hero. Picking another hero SHALL show that quest's battles and battle details read-only: no countdown, no score inputs, no points summary, and an "Open the current quest" action. The browsed hero SHALL be held in the URL (`?hero=`), so reload, Back and shared links keep it; an id the catalog does not have SHALL be ignored.

#### Scenario: Browse Cyrus during Nubari

- **GIVEN** Nubari is running
- **WHEN** the player picks Cyrus
- **THEN** Cyrus's 17 battles show without score inputs, the URL holds `?hero=` Cyrus's id, and "Open the current quest" returns to Nubari

### Requirement: Desktop and mobile layouts

Both layouts SHALL read header, summary, battles, goal drops, attempts, rewards. On desktop (768px and up) the header SHALL sit above two columns: that sequence on the left, and the selected battle's detail on the right, with battle 1 selected by default (or the first battle in the points-left list once any score is entered). The right column SHALL stay in view (sticky under the top bar) and scroll on its own, so picking any battle shows its detail. On mobile the page SHALL be one column, with every tier's battles shown; selecting a battle SHALL open it full screen, titled "Battle N · Tier" with its node frame, with the detail in the body and Previous / Next with "N of 17" in the footer. Opening another battle, in the full-screen view or the desktop column, SHALL show it from its top, not at the previous battle's scroll position.

#### Scenario: Desktop low battle

- **GIVEN** a 1440px viewport scrolled to battle 16
- **WHEN** the player picks battle 16
- **THEN** battle 16's detail is in view

#### Scenario: Mobile score entry

- **GIVEN** a 420px viewport
- **WHEN** the player taps battle 4
- **THEN** a full-screen view opens titled "Battle 4 · Uncommon" with battle 4's detail and score inputs, and Next opens battle 5
