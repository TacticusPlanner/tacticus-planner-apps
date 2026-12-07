## ADDED Requirements

### Requirement: The widget header shows today's energy total

Once today's plan is ready, the widget header SHALL show today's real energy used against the daily energy beside the title, with the energy icon and an accessible "Daily energy used" label. It SHALL read the same shared computation as Today's "Daily energy used" glance tile (see `daily-raids-today`) and use its format, so both always agree. It SHALL NOT be shown without a ready plan.

#### Scenario: Same total as Today

- **GIVEN** 120 energy spent today and a daily energy of 288
- **WHEN** the widget renders
- **THEN** its header shows "120 / 288" with the energy icon, as Today's glance does

#### Scenario: Limit reached

- **GIVEN** 300 energy spent today and a daily energy of 288
- **WHEN** the widget renders
- **THEN** its header shows "300 / 288" in the over-limit colour

#### Scenario: No limit

- **GIVEN** a daily energy of 0 and 400 energy spent today
- **WHEN** the widget renders
- **THEN** its header shows "400" alone

#### Scenario: No plan

- **WHEN** the account has no active goals, nothing is farmable, or the plan is loading or failed to load
- **THEN** the header shows no energy total
