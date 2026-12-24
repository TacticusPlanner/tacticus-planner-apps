## ADDED Requirements

### Requirement: The open track tab is in the address

The page SHALL keep the open tab in the address (`?track=`), without a history entry per switch, so a link and a reload open the same tab. Whole event, the default, SHALL be written as no parameter, and an unknown value SHALL show it.

#### Scenario: Opening a link to a track

- **WHEN** a player opens `/plan/campaign-events?track=extremis`
- **THEN** the page opens on the Extremis tab
