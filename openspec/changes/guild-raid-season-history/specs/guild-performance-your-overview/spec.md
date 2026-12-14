## ADDED Requirements

### Requirement: Your overview on a summarised season

On a season with detail `Summary`, "Your season" and the per-encounter comparison SHALL show from the summary, as on a full season. "Your best hits" SHALL be replaced by the "Detail isn't kept" note (see `guild-performance-shell`), without the "All N of your hits on Damage" link.

"Copy my season for Discord" SHALL stay available. It builds its first line from the caller's player figures. It builds one line per rarity from their per-enemy figures:

- hits: the sum of the enemies' hits
- average: the summed damage ÷ the summed hits
- best: the highest per-enemy max, with that enemy's name

#### Scenario: Copy on a summarised season

- **GIVEN** season 110 with detail `Summary`, where the caller hit Legendary Hive Tyrant 7 times for 9,800,000 (best 2,100,000) and Legendary Magnus 5 times for 6,200,000 (best 2,880,000)
- **WHEN** they copy their season
- **THEN** the Legendary line reads "Legendary: 12 hits · average 1.33M · best 2.88M (Magnus)" (16,000,000 / 12 = 1,333,333)
