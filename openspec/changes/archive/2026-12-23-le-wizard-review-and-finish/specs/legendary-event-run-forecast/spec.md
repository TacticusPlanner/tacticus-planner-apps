## MODIFIED Requirements

### Requirement: Run forecast section

The Plan tab SHALL open with a **Run forecast** section above the Upgrade impact and the Token plan, headed like the other sections (a level-2 heading with an info button holding what the forecast counts) and always shown, its description line the last forecast run's outcome ("By the end of run 3: 6,136 points · Unlock 75 shards short", or "By the end of run 3: 6,136 points · every reward step reached · 2 chests past Two blue stars (+50 shards)" once every step is reached, the part past the last step only when it has chests or shards). Its card SHALL show one block per run 1–3 with its state (Done, Now, Next, Planned) as a badge; every block opens with **figure tiles**, each with its game icon, the number large and a short name under it: a full-width tokens tile ("6" over "of 32 tokens planned", with a bar of the tokens used of the supply, then the supply split ("28 free + 4 ad", with "+ B bonus delivery" when non-zero; omitted when every token is free) with "N left over" when non-zero and the unwatched-ad note when today's ad counts; a Done block has no tokens tile), then Points, Shards and Chests at the end of the run, Points and Chests with what the run adds beside the number ("+1,136"). A Done block shows its title, state and tiles only. Other blocks then show only what the tiles do not: the reward steps reached as gold chips (the step's rarity and stars) followed by the next step ("Next: <step> · S shards short", or "Every reward step reached", followed by " · N chests past Two blue stars (+S shards)" when the forecast has chests or shards past the last step); the currency line with the event's own currency icon, or a generic coin where the game files have none ("+175 currency earned, 35 left after chests"); and the Oh So Close hint when present; and, signed in, that run's inputs (`legendary-event-run-inputs`: missions, packs) edited in place. When any run has tokens left over and the plan is shorter than the supply, a warning callout under the runs SHALL say "N tokens with nothing to play: add a team or raise a depth to use them" with a **Go to Teams** button that opens the first lane with points left. The forecast SHALL recompute when a run's inputs save. With an empty plan the forecast SHALL still render (inputs alone can open chests). While supply inputs load the section SHALL show a skeleton; when the event's catalog record failed to load it SHALL be hidden with the Run status card's failure note.

On the run tab the Run status card SHALL show every fact once (with synced values; otherwise its usual loading, unavailable and no-entry states): "Event N of 3"; the token line ("0/12 tokens, next in 7 min") with, under it, the Now run's supply (else the Next run's) as "T left this run", plus "A from ads", "B bonus delivery" and "U with nothing to play" when non-zero (U only when the plan plays some of the run's tokens), and the unwatched-ad note; two tiles, Points and Shards, under a caption "Now → End of run R" ("End of next run" for an unknown run), each with its synced value large and under it the forecast's ending value and what the run adds ("→ 12,508 +95"), the run's currency ("+300 earned", what is left after chests) in the caption's "i" and no currency or chests tile; the next points milestone; one character step line, where C is the shards the step takes on its own so its star count is not read as a shard count (REQ-307): "<step> at token N this run · then <next step> (costs C shards), S shards short" when a planned token of this run reaches a step, with " · counts on A ad tokens" (or "counts on bonus delivery", or "counts on A ad tokens and bonus delivery") right after "this run" when that token comes after the run's free tokens, and "then <next step> (costs C shards), T tokens short this run, S shards short" when the next step has a token shortfall (see "Tokens short of the next step"); else "Next: <step> (costs C shards) · S shards short at the end of the run", with "· reached at token N (run R)" when a later run's token reaches it, or, when the step has a token shortfall, "Next: <step> (costs C shards) · T tokens short this run" with the shards and the later token on a second, muted line ("S shards short at the end of the run · reached at token N (run R)"); the token shortfall adds " · watching the daily ads covers it", " · bonus delivery covers it" or " · the daily ads and bonus delivery cover it" when the tokens the supply leaves out cover it; or "Every reward step reached"; once every step is reached by the end of the run, the line SHALL add " · N chests past Two blue stars (+S shards)" from the run's forecast when it has chests or shards past the last step; the Oh So Close hint when present, as an amber callout; and the run's Close the gap section. Without a forecast the tiles SHALL show only the synced value and there is no step line. On Overview the Run status card SHALL show the same token lines, tiles and step line, followed by a compact Reward outlook headed "To reach <step>" without its own shards line (hidden once every step is reached); the run tab shows no Reward outlook.

#### Scenario: Run status on the run tab

- **GIVEN** one token left in run 1, 12,413 points, 160 currency, 15 chests and 375 shards, and a plan whose token reaches milestone 27 and Unlock
- **WHEN** the run tab renders
- **THEN** Run status shows "1 left this run", the tiles Points 12,413 → 12,508 +95 and Shards 375 → 400 +25 under "Now → End of run 1", no currency or chests tile (the caption's "i" names 300 currency earned and 110 left after chests), "Next milestone: 87 points to milestone 27 (+300 currency)" and "Unlock at token 1 this run · then 4 stars (costs 120 shards), 120 shards short", with no Reward outlook

#### Scenario: Run status names the token shortfall

- **GIVEN** the Now run ends short of Unlock by 25 shards, a later run's token 4 reaches it, the plan has tokens left to play, and 3 more tokens this run would reach it while Show paid options is on and bonus delivery is neither planned nor bought
- **WHEN** the run tab renders
- **THEN** the step line reads "Next: Unlock (costs 400 shards) · 3 tokens short this run · bonus delivery covers it" over "25 shards short at the end of the run · reached at token 4 (run 2)"

#### Scenario: A step this run that counts on ad and bonus delivery tokens

- **GIVEN** the Now run supplies 2 free, 2 ad and 6 bonus delivery tokens, and its 6th planned token reaches Unlock
- **WHEN** the run tab renders
- **THEN** the step line reads "Unlock at token 6 this run · counts on 2 ad tokens and bonus delivery · then 4 stars (costs 120 shards), 120 shards short"

#### Scenario: Stale ad flag

- **GIVEN** the worked example with `hasUsedAdForExtraTokenToday` true observed 21 hours ago (the run day before)
- **WHEN** the supply is computed
- **THEN** the Now run counts 4 ad tokens, today's included

#### Scenario: Forecast header on the worked example

- **WHEN** the Plan tab renders the worked forecast
- **THEN** the section's description line reads "By the end of run 3: 6,136 points · Unlock 75 shards short"

#### Scenario: Run block lines on the worked example

- **WHEN** the Plan tab renders the worked forecast
- **THEN** run 2's block shows the tiles 6 of 32 tokens planned (with "28 free + 4 ad · 26 left over"), 6,136 points +1,136, 275 shards and 11 chests +1, then "Next: Unlock · 125 shards short" and "+175 currency earned, 35 left after chests", without repeating the tiles' totals

#### Scenario: Leftover tokens line

- **WHEN** the Plan tab renders the worked forecast
- **THEN** a warning callout reads "94 tokens with nothing to play: add a team or raise a depth to use them" and its Go to Teams button opens Alpha's Teams section

#### Scenario: Desktop layout

- **WHEN** the forecast renders at or above 768px
- **THEN** the three run blocks sit side by side in run order, each in its own box, the Now block (else the Next block) outlined in the primary colour

#### Scenario: Mobile layout

- **WHEN** the forecast renders below 768px
- **THEN** a run switch (Run 1, Run 2, Run 3) above the card shows one run at a time, starting on the Now (else the Next) run, with no horizontal scroll

#### Scenario: Run status names the next step's shard cost

- **GIVEN** the event unit is Legendary 4 stars with 5 shards and the plan reaches no step by the end of the Now run
- **WHEN** the run tab renders
- **THEN** the step line reads "Next: Legendary 5 stars (costs 180 shards) · 175 shards short at the end of the run", the step drawn as its rarity and stars
