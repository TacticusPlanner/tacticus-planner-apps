## MODIFIED Requirements

### Requirement: Run forecast section

The Plan tab SHALL open with a collapsible **Run forecast**, above the Token plan, collapsed by default and remembered per device, headed by the last forecast run's outcome ("By the end of run 3: 6,136 points · Unlock 75 shards short", or "By the end of run 3: 6,136 points · every reward step reached · 2 chests past Two blue stars (+50 shards)" once every step is reached, the part past the last step only when it has chests or shards). Expanded, it SHALL show one block per run 1–3 with its state (Done, Now, Next, Planned); Done blocks show their title and the Done state only, with nothing to expand on mobile; other blocks open with an icon summary (tokens used of the supply, ending points, chests and shards, each by its game glyph), then only what the summary does not show, each fact once and each line with its icon: the supply split ("28 free + 4 ad", with "+ B bonus delivery" when non-zero; omitted when every token is free) with "N left over" when non-zero and the unwatched-ad note when today's ad counts; what the run adds ("+1,136 points · +175 currency earned, 35 left after chests · +1 chests"); the character step ("Reached <steps> · Next: <step> · S shards short", or just the next step, or "Every reward step reached", followed by " · N chests past Two blue stars (+S shards)" when the forecast has chests or shards past the last step); and the Oh So Close hint when present; and, signed in, that run's inputs (`legendary-event-run-inputs`: missions, packs) edited in place. When any run has tokens left over and the plan is shorter than the supply, a line SHALL say "N tokens with nothing to play: add a team or raise a depth to use them" linking to the first lane with points left. The forecast SHALL recompute when a run's inputs save. With an empty plan the forecast SHALL still render (inputs alone can open chests). While supply inputs load the section SHALL show a skeleton; when the event's catalog record failed to load it SHALL be hidden with the Run status card's failure note.

On the run tab the Run status card SHALL show every fact once (with synced values; otherwise its usual loading, unavailable and no-entry states): "Event N of 3"; the token line ("0/12 tokens, next in 7 min") with, under it, the Now run's supply (else the Next run's) as "T left this run", plus "A from ads", "B bonus delivery" and "U with nothing to play" when non-zero (U only when the plan plays some of the run's tokens), and the unwatched-ad note; two tiles, Points and Shards, under a caption "Now → End of run R" ("End of next run" for an unknown run), each with its synced value large and under it the forecast's ending value and what the run adds ("→ 12,508 +95"), the run's currency ("+300 earned", what is left after chests) in the caption's "i" and no currency or chests tile; the next points milestone; one character step line: "<step> at token N this run · then <next step>, S shards short" when a planned token of this run reaches a step, with " · counts on A ad tokens" (or "counts on bonus delivery", or "counts on A ad tokens and bonus delivery") right after "this run" when that token comes after the run's free tokens, and "then <next step>, T tokens short this run (S shards)" when the next step has a token shortfall (see "Tokens short of the next step"); else "Next: <step> · S shards short at the end of the run", with "· reached at token N (run R)" when a later run's token reaches it, or, when the step has a token shortfall, "Next: <step> · T tokens short this run" with the shards and the later token on a second, muted line ("S shards short at the end of the run · reached at token N (run R)"); the token shortfall adds " · watching the daily ads covers it", " · bonus delivery covers it" or " · the daily ads and bonus delivery cover it" when the tokens the supply leaves out cover it; or "Every reward step reached"; once every step is reached by the end of the run, the line SHALL add " · N chests past Two blue stars (+S shards)" from the run's forecast when it has chests or shards past the last step; the Oh So Close hint when present, as an amber callout; and the run's Close the gap section. Without a forecast the tiles SHALL show only the synced value and there is no step line. On Overview the Run status card SHALL show the same token lines, tiles and step line, followed by a compact Reward outlook headed "To reach <step>" without its own shards line (hidden once every step is reached); the run tab shows no Reward outlook.

#### Scenario: Run status on the run tab

- **GIVEN** one token left in run 1, 12,413 points, 160 currency, 15 chests and 375 shards, and a plan whose token reaches milestone 27 and Unlock
- **WHEN** the run tab renders
- **THEN** Run status shows "1 left this run", the tiles Points 12,413 → 12,508 +95 and Shards 375 → 400 +25 under "Now → End of run 1", no currency or chests tile (the caption's "i" names 300 currency earned and 110 left after chests), "Next milestone: 87 points to milestone 27 (+300 currency)" and "Unlock at token 1 this run · then 4 stars, 120 shards short", with no Reward outlook

#### Scenario: Run status names the token shortfall

- **GIVEN** the Now run ends short of Unlock by 25 shards, a later run's token 4 reaches it, the plan has tokens left to play, and 3 more tokens this run would reach it while Show paid options is on and bonus delivery is neither planned nor bought
- **WHEN** the run tab renders
- **THEN** the step line reads "Next: Unlock · 3 tokens short this run · bonus delivery covers it" over "25 shards short at the end of the run · reached at token 4 (run 2)"

#### Scenario: A step this run that counts on ad and bonus delivery tokens

- **GIVEN** the Now run supplies 2 free, 2 ad and 6 bonus delivery tokens, and its 6th planned token reaches Unlock
- **WHEN** the run tab renders
- **THEN** the step line reads "Unlock at token 6 this run · counts on 2 ad tokens and bonus delivery · then 4 stars, 120 shards short"

#### Scenario: Stale ad flag

- **GIVEN** the worked example with `hasUsedAdForExtraTokenToday` true observed 21 hours ago (the run day before)
- **WHEN** the supply is computed
- **THEN** the Now run counts 4 ad tokens, today's included

#### Scenario: Forecast header on the worked example

- **WHEN** the Plan tab renders the worked forecast
- **THEN** the collapsed header reads "By the end of run 3: 6,136 points · Unlock 75 shards short"

#### Scenario: Run block lines on the worked example

- **WHEN** the worked forecast is expanded
- **THEN** run 2's block shows its icon summary (6/32 tokens, 6,136 points, 11 chests, 275 shards), then "28 free + 4 ad · 26 left over", "+1,136 points · +175 currency earned, 35 left after chests · +1 chests" and "Next: Unlock · 125 shards short", without repeating the summary's totals

#### Scenario: Leftover tokens line

- **WHEN** the worked forecast is expanded
- **THEN** it shows "94 tokens with nothing to play: add a team or raise a depth to use them" linking to Alpha's Teams section

#### Scenario: Desktop layout

- **WHEN** the forecast is expanded at or above 768px
- **THEN** the three run blocks sit side by side in run order

#### Scenario: Mobile layout

- **WHEN** the forecast is expanded below 768px
- **THEN** the run blocks stack in run order, the Now (or Next) block open and the others collapsed to their state and icon summary, with no horizontal scroll
