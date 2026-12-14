## ADDED Requirements

### Requirement: Tokens loads older seasons

When Tokens opens at any level other than No access, the guild stores fewer than 12 seasons, and the summary's `seasons` lists not-loaded seasons, Tokens SHALL send one `POST guild/raid/seasons/load-history` request, in which the API loads them newest first until the guild stores 12 or none are left. The tokens read SHALL be read again when it answers.

While it runs, the table SHALL show each season expected (the newest not-loaded ones, as many as the 12 still lack) as a placeholder column headed with its number and a busy indicator, with `aria-busy`. On mobile, each card's spark-bars SHALL show them as placeholder bars.

- Seasons Tacticus no longer serves are skipped by the API without a message.
- When the answer reports a season that failed (`failedAt`), or the request itself fails (a 429 included), Tokens SHALL remove the placeholders, keep what loaded, and show one inline line above the table: "Couldn't load older seasons" with Retry, which sends the request again.

The rest of Tokens SHALL stay usable throughout. Leaving the page SHALL NOT cancel a request already sent; the API finishes it.

#### Scenario: A newly registered guild opens Tokens

- **GIVEN** stored seasons 115 (live) and 114, and not-loaded seasons 113 down to 104
- **WHEN** a member opens Tokens
- **THEN** one load-history request is sent, seasons 113 to 104 show as placeholder columns while it runs, and 12 seasons show when it answers

#### Scenario: Loading fails

- **GIVEN** a load-history answer that stored 113 and 112 and reports `failedAt` 111
- **WHEN** Tokens is loading older seasons
- **THEN** seasons 113 and 112 stay in the table, the placeholders go, and "Couldn't load older seasons" with Retry shows above the table

#### Scenario: Nothing to load

- **GIVEN** a guild with 12 stored seasons
- **WHEN** a member opens Tokens
- **THEN** no load request is sent
