## MODIFIED Requirements

### Requirement: The Library lists every campaign at each tier

The public Library SHALL have a Campaigns collection at `/library/campaigns`, available signed out, built from the
`campaign-definitions` and `campaign-battles` datasets. It SHALL list one card per campaign group and tier that has
battles: first a **Campaigns** section with the standing campaigns by storyline, each as Standard, Elite, Mirror and
Mirror Elite, then a **Campaign events** section with each event as Standard then Extremis. Each card SHALL show the
campaign's icon, its name with its tier, and its number of battles, and SHALL link to the campaign's page. Campaign
icons SHALL sit in a box wide enough for the winged Elite and Extremis icons, so every icon fills the same height. A group the
app cannot name SHALL be left out. While the datasets load the page SHALL show a loading state, a failed read SHALL
offer Retry, and with no campaigns it SHALL say none are available.

#### Scenario: The list shows campaigns then campaign events

- **WHEN** a user opens `/library/campaigns`
- **THEN** the Campaigns section lists Indomitus, Indomitus Elite, Indomitus Mirror and Indomitus Mirror Elite before
  the next storyline, and the Campaign events section lists each event's Standard card before its Extremis card

#### Scenario: A card opens the campaign

- **WHEN** a user activates the Indomitus Mirror Elite card
- **THEN** the URL becomes `/library/campaigns/eliteMirror1`
