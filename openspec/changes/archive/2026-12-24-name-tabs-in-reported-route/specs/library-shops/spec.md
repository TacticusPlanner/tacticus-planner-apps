## ADDED Requirements

### Requirement: The selected shop is in the address

The page SHALL keep the selected shop in the address (`?shop=`), without a history entry per switch, so a link and a reload open the same shop. The default shop (Guild) SHALL be written as no parameter, and an unknown value SHALL show it.

#### Scenario: Opening a link to a shop

- **WHEN** a user opens `/library/shops?shop=war`
- **THEN** the page opens on the Guild War shop
