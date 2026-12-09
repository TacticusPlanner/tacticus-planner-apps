## MODIFIED Requirements

### Requirement: The Run status card shows the reward outlook

Below its synced figures the Run status card SHALL show a **Reward outlook**: "Next: <step> · S / threshold shards" (step names translated: Unlock, 4 stars, 5 stars, Blue star, Mythic, Two blue stars); "N more chests costing X currency" (X = the cost of chests K + 1 through chests required); "N points to reach M · about B battles per lane"; and a "How this is worked out" disclosure listing, one line each, the synced base, the future mission and bundle currency, the per-payout bonus, and the note "Later runs add only the missions and bundle you plan for them; the current run's are already in your synced currency." Under the Now / End of run tiles (Overview with a synced entry) the outlook is compact: headed "To reach <step>", with "How this is worked out" as an "i" info button by that heading in place of the disclosure, without the "Next:" shards line, and hidden once every step is reached. With a synced entry and a known run, the outlook SHALL count future runs' missions, bundle and close shards only through the run the table forecasts (the run in progress, else the next run): a later run's missions can't pay for chests before that run (Lysander between runs 1 and 2: 4 stars at 14,500 points, as the plan wizard and the token plan aim, not 14,250 with run 3's missions). It SHALL show "Every reward step reached" when every step is reached, followed by "N chests left in this event · up to S more shards" when the ladder has chests left (Uthar with 10 of 54 chests claimed: "44 chests left in this event · up to 1,100 more shards"), "Not reachable this event (needs N chests, the event has M)" when beyond the chest ladder, "Enough currency for the chests now" when no points are needed and the currency in hand covers the chests, "N currency short today · your later runs' missions and bundles cover it" when no points are needed but later runs' currency is, and "Points alone can't cover it: N currency short" when beyond the points ladder. Without a synced entry it SHALL show the outlook computed from zero with a "No synced progress yet" note. While the event's catalog record is loading the outlook SHALL show a skeleton; when the catalog read failed the outlook SHALL be hidden and the card's existing failure note shown.

#### Scenario: Outlook on the Uthar example

- **WHEN** the Run status card renders the worked Uthar example between runs 2 and 3
- **THEN** it shows "Next: Unlock · 250 / 400 shards", "6 more chests costing 1,850 currency" and "5,000 points to reach 10,000 · about 6.7 battles per lane"

#### Scenario: Explanation

- **WHEN** the user opens "How this is worked out" on the Uthar example between runs 2 and 3
- **THEN** it lists 120 currency in hand and 10 chests claimed, 250 from run 3 missions, 300 from the run 3 bundle, no payout bonus, and the note about started runs

#### Scenario: Run 3's missions wait for run 3

- **GIVEN** Uthar's run 2 is in progress and run 3 plans 10 missions and the bundle
- **WHEN** the Run status card renders the outlook
- **THEN** it counts no future run's currency, so the points target is higher than between runs 2 and 3
