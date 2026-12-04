# guild-performance-loops Specification

## Purpose

The Loops tab of Guild Raid performance: one card per boss with a bar per loop, season summary tiles, and a dialog that breaks a boss down by loop, limited by the caller's raid access level.

## Requirements

### Requirement: Loops shows one card per boss with a bar per loop

The Loops tab SHALL answer "How many tokens did each boss cost, loop by loop, and are we getting faster?" from the summary's `loops`. Those count Legendary and Mythic only, season-wide, ignoring the encounters, damage and kills filters; the boss pick still chooses which boss cards show. With the automatic pick that is the loop, the season's five highest sets, so the sets fought only on the first pass (Legendary 1 to 3 today) have no card. A control bar SHALL hold the Metric (Tokens · Efficiency · Players · Bombs), the Bar scale (All bosses · Per boss, default All bosses), the legend (left prime, boss and right prime colours; killed, alive and skipped marks), and a definition line that changes with the metric.

"Season at a glance" SHALL show one card per boss, side by side in one row on desktop, in fight order from left to right (Legendary 4, 5, then Mythic 1, 2, 3). The card header is a button that opens the boss dialog and shows the boss's name over its rarity and set. Each loop row shows its label (with an amber "NOW" on the running loop) and its value on one line, then a bar and three outcome marks (left prime, boss, right prime; filled = killed, ring = alive, dash = skipped, none = not started). The running loop is the last loop of a live season, and its bar is striped. A loop that never reached the boss's set reads "Not reached in this loop".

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
- **THEN** five cards sit in one row, Legendary 4, 5, then Mythic 1, 2, 3, and there is no card for Legendary 1 to 3

### Requirement: Season summary tiles answer whether we are getting faster

Under the cards, four tiles SHALL show:

- Loops completed: loops followed by a later loop, with the caption "Now at <rarity> <set> · <d> days per loop so far". Days per loop is the time from loop 1's `firstHitAt` to the last completed loop's `lastHitAt`, divided by the completed loops, to one decimal.
- Tokens per loop: the mean tokens of the completed loops, with the caption "Down from N on loop 1", "Up from N on loop 1", or "Needs one completed loop".
- Least efficient boss: the boss with the highest mean tokens per 10M HP, captioned "costliest per unit of HP, not simply the biggest".
- Primes skipped: the count of prime outcomes `Skipped`, naming them, or "None skipped".

#### Scenario: Worked example

- **GIVEN** a live season whose loops 1, 2 and 3 cost 52, 45 and 41 tokens, with loop 4 running; loop 1's first hit on Nov 20 at 10:00 and loop 3's last hit on Nov 27 at 22:00
- **WHEN** the tiles are shown
- **THEN** Loops completed reads 3 with "2.5 days per loop so far" (7.5 days / 3), and Tokens per loop reads "46.0" ((52 + 45 + 41) / 3) with "Down from 52 on loop 1"

### Requirement: The boss dialog breaks a boss down by loop

The boss dialog SHALL list one row per loop: boss tokens, left and right prime tokens with their outcomes, the boss outcome, HP left ("18.72M/37.50M"), bombs and members. Under the rows, four tiles: season tokens, boss vs primes ("31 · 9 left · 7 right"), killed ("3 / 4" loops the boss was killed in, of the loops that reached it), and tokens per 10M of boss HP (the mean over loops with a maximum HP).

#### Scenario: Open

- **WHEN** a member activates Magnus's card header
- **THEN** a dialog opens with Magnus's loop rows and the four tiles

### Requirement: Loops follows the level

Loops SHALL show the same content at Whole guild, Own hits and guild totals, and Guild totals (unconfirmed): guild figures only. At Own hits only, `loops` is null and the tab SHALL show the own-hits-only note instead. A season with no Legendary or Mythic hits SHALL read "No Legendary or Mythic boss encounters recorded for this season yet." under "Season at a glance".

#### Scenario: Own hits only

- **GIVEN** an Officer whose level is Own hits only
- **WHEN** they open Loops
- **THEN** they see the own-hits-only note and no cards

### Requirement: Loops on mobile scrolls the cards sideways

On mobile, the cards SHALL sit in one row that scrolls sideways and snaps to each card, the metric SHALL be a select, the legend SHALL sit behind an info button, the bar scale SHALL be hidden (All bosses), the tiles SHALL form a 2 × 2 grid, and the boss dialog SHALL open as a full-height sheet.

#### Scenario: On mobile

- **WHEN** a member opens Loops on a 390px screen
- **THEN** the boss cards scroll sideways one after another and the metric is a select
