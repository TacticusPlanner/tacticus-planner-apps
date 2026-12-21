## MODIFIED Requirements

### Requirement: Stats by rank

The Details tab SHALL show Health, Damage and Armour for every rank from Stone I to the highest rank in
the game's ladder, at the shown rarity and stars, marking the shown rank. Each rank's values count every slot of the ranks
below it and none of its own, except the shown rank, which counts the slots the Power requirement counts. Ranks above the highest rank
the shown rarity allows SHALL stay on the axis but be faded and marked as above the cap.

#### Scenario: Ranks above the cap are faded

- **GIVEN** the page shows Uncommon stars, whose rank cap is Bronze I
- **WHEN** Stats by rank is shown
- **THEN** Bronze II to the top rank are faded (on desktop a chart notes "above the cap" while one is
  read out; on mobile those table rows are muted and say so to screen readers), and the
  footnote reads "Faded ranks are above Bronze I, the cap for these stars."

#### Scenario: On desktop, three charts

- **WHEN** the page is at least 768px wide
- **THEN** Stats by rank shows three separate charts, one per stat, each from 0, with a marker at the
  shown rank and a hover readout ("Adamantine II: 7,955", with the note "yours" for an owned unit at
  that rank)

#### Scenario: Hovering does not move a chart

- **WHEN** the player hovers any rank, including one above the cap, in any language
- **THEN** the chart's heading keeps its height: the stat and note on one line, the readout on the next

#### Scenario: On mobile, a table

- **WHEN** the page is narrower than 768px
- **THEN** Stats by rank is a table of rank, Health, Damage and Armour with the shown rank's row
  highlighted
