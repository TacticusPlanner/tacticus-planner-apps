## RENAMED Requirements

- FROM: `### Requirement: Loops on mobile stacks cards`
- TO: `### Requirement: Loops on mobile scrolls the cards sideways`

## MODIFIED Requirements

### Requirement: Loops shows one card per boss with a bar per loop

The Loops tab SHALL answer "How many tokens did each boss cost, loop by loop, and are we getting faster?" from the summary's `loops`. Those count Legendary and Mythic only, season-wide, ignoring the encounters, damage and kills filters; the boss pick still chooses which boss cards show. With the automatic pick that is the loop, the season's five highest sets, so the sets fought only on the first pass (Legendary 1 to 3 today) have no card. A control bar SHALL hold the Metric (Tokens · Efficiency · Players · Bombs), the Bar scale (All bosses · Per boss, default All bosses), the legend (left prime, boss and right prime colours; killed, alive and skipped marks), and a definition line that changes with the metric.

"Season at a glance" SHALL show one card per boss, side by side in one row on desktop, the highest rarity first and a rarity's sets in fight order (Mythic 1, 2, 3, then Legendary 4, 5). The card header is a button that opens the boss dialog and shows the boss's name over its rarity and set. Each loop row shows its label (with an amber "NOW" on the running loop) and its value on one line, then a bar and three outcome marks (left prime, boss, right prime; filled = killed, ring = alive, dash = skipped, none = not started). The running loop is the last loop of a live season, and its bar is striped. A loop that never reached the boss's set reads "Not reached in this loop".

| Metric     | Bar                                                 | Value                                     |
| ---------- | --------------------------------------------------- | ----------------------------------------- |
| Tokens     | stacked left prime · boss · right prime battle hits | "6 · 2/1" (boss · left/right)             |
| Efficiency | tokens per 10M of boss HP                           | two decimals; "—" without `bossMaximumHp` |
| Players    | `members`                                           | integer                                   |
| Bombs      | `bombs`                                             | integer                                   |

All bosses scales every bar against the largest value on the page; Per boss scales against the largest in its card.

Assumptions: a raid token is one battle hit and bombs spend none; primes are optional.

#### Scenario: Worked example of efficiency

- **GIVEN** loop 1 of Legendary `guildBossAvatarMagnus` with `bossHits` 6, `leftPrimeHits` 2, `rightPrimeHits` 1 and `bossMaximumHp` 37,500,000
- **WHEN** the metric is Efficiency
- **THEN** tokens are 6 + 2 + 1 = 9, boss HP is 37,500,000 / 10,000,000 = 3.75 units of 10M, and the value reads 9 / 3.75 = "2.40"

#### Scenario: The loop's cards side by side

- **GIVEN** a season whose loop is Mythic 3 to Legendary 4 and the automatic pick
- **WHEN** a member opens Loops on desktop
- **THEN** five cards sit in one row, Mythic 1, 2, 3, then Legendary 4, 5, and there is no card for Legendary 1 to 3

### Requirement: Loops on mobile scrolls the cards sideways

On mobile, the cards SHALL sit in one row that scrolls sideways and snaps to each card, the metric SHALL be a select, the legend SHALL sit behind an info button, the bar scale SHALL be hidden (All bosses), the tiles SHALL form a 2 × 2 grid, and the boss dialog SHALL open as a full-height sheet.

#### Scenario: On mobile

- **WHEN** a member opens Loops on a 390px screen
- **THEN** the boss cards scroll sideways one after another and the metric is a select
