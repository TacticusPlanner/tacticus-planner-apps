## MODIFIED Requirements

### Requirement: Today lays out its sections as a dashboard

On Dailies › Raids, Today SHALL show, from top to bottom: the page toolbar, a row of glance tiles (see "Today shows glance tiles"), and a grid of cards: Today's plan, Bonus raids, Shop recommendations, Onslaught and Today's attempts. Each card SHALL be a named region with its own level-2 heading.

The page toolbar SHALL hold, in its first row, the project selector and the Raids Filters trigger (Find) and Group by (View); the "Plan options" caption and its two chips SHALL take the row below. Planning settings is the page header's Settings button. When a row is too narrow it SHALL wrap without hiding or truncating any control. While a quick filter is on, its one-line note SHALL appear on its own line directly below the chips.

The card grid SHALL size its tracks from the width of the page content, not the viewport, so an open or collapsed section menu is accounted for:

- at least 84rem: four equal tracks. Today's plan spans tracks 1–2, the third track stacks Bonus raids then Shop recommendations, and the fourth stacks Onslaught then Today's attempts;
- at least 42rem: two tracks. Today's plan spans both, and the two stacks form the second row side by side in the same pairs;
- below 42rem: one track, with every card stacked.

Cards SHALL keep their own height, except Today's plan while it is held (see "The cards below Today's plan stay in place"). A card that sits under another in a stack SHALL start directly below it, and a card that is not rendered SHALL let the next card in its stack move up. The reading and keyboard focus order SHALL be Today's plan, Bonus raids, Shop recommendations, Onslaught, Today's attempts at every track count, and it SHALL match the visual order.

On this page only, the content width cap SHALL be 150rem (2400px) instead of the app's default 100rem (1600px).

Assumptions:

- One resource card needs 20rem to stay readable, so no track is narrower than 20rem except in the one-track layout on a phone.
- The 768px desktop/mobile breakpoint is the app's existing `useIsMobile()` split. Below it this change renders the same cards in the one-track layout; a dedicated mobile form is a separate change.

#### Scenario: Four tracks on a wide monitor

- **GIVEN** a 2560px-wide window with the section menu open
- **WHEN** the user opens Dailies › Raids
- **THEN** the content is at most 2400px wide, Today's plan spans the first two of four tracks, Bonus raids sits above Shop recommendations in the third, and Onslaught sits above Today's attempts in the fourth

#### Scenario: Two tracks on a narrow desktop

- **GIVEN** the page content is between 42rem and 84rem wide (for example a 1024px window with the section menu open)
- **WHEN** Today renders
- **THEN** Today's plan spans the full width, and below it the Bonus raids / Shop recommendations stack and the Onslaught / Today's attempts stack sit side by side

#### Scenario: One track on a phone

- **GIVEN** a 390px-wide viewport
- **WHEN** Today renders
- **THEN** the cards stack in the order Today's plan, Bonus raids, Shop recommendations, Onslaught, Today's attempts, with no horizontal scroll

#### Scenario: Focus order follows the cards

- **WHEN** a keyboard user tabs through Today at any width
- **THEN** focus moves through Today's plan, then Bonus raids, then Shop recommendations, then Onslaught, then Today's attempts

#### Scenario: Missing cards close up

- **GIVEN** there are no Bonus raids entries below the energy limit and no goal needs an Onslaught run today
- **WHEN** Today renders with four tracks
- **THEN** Shop recommendations is at the top of the third track and Today's attempts is at the top of the fourth, with no empty space reserved above them

#### Scenario: Wider cap applies to Raids only

- **WHEN** the user opens Dailies › HSE on the same 2560px window
- **THEN** its content is still capped at 1600px

#### Scenario: Controls wrap without truncation

- **GIVEN** the German UI and a page content width too narrow for the controls on one line
- **WHEN** Today renders
- **THEN** Group by wraps under the Find controls, still at the right, and every label is shown in full

#### Scenario: Quick filter note under the row

- **WHEN** the player turns on Combine goals
- **THEN** its one-line note appears directly below the chips

#### Scenario: Tour steps point at the cards

- **WHEN** a user runs the Today tour on desktop or mobile
- **THEN** the schedule step highlights the Today's plan area (Bonus raids in its place at the energy limit), the energy step highlights the Daily energy used tile, the campaign event step highlights the Campaign event tile, and the Today's attempts and Onslaught steps highlight their cards
- **AND** the navigation step highlights the section menu on desktop (its reopen toggle when collapsed) and the section tabs on mobile
- **AND** a step whose card is left out today (Onslaught, or the shop offer groups when nothing is worth buying) is dropped from the tour rather than left without a target

## ADDED Requirements

### Requirement: The cards below Today's plan stay in place

When the raids change while Today is open (a sync, an edited goal) and a card below the plan is on screen, or would come onto it, that card SHALL stay where it is on screen instead of following the plan's new height. This SHALL apply wherever the cards sit below the plan (one and two tracks), and SHALL hold for the first card after the plan: Bonus raids while it is there, otherwise Shop recommendations. A Bonus raids card that newly appears SHALL NOT take its height from the plan.

- A plan that gets shorter SHALL keep the freed height at the end of its card, up to two thirds of the screen's height; beyond that it takes its own height.
- A plan that gets longer, or Bonus raids taking its place, SHALL show its first rows in the height it had, but at least 18rem, with a "Show all N" control for the rest, N being the raids in the list. It SHALL be shown in full when shortening it would hide no more than the control itself covers. When Bonus raids stands there cut to its top entries, the control SHALL read "Show more" instead. Keyboard focus moving into the hidden rows SHALL show the whole list, and activating the control SHALL move focus to the first row that was hidden. When the plan is above the screen it SHALL grow in full, with the page scrolled along so that the cards on screen stay in place, also in browsers without scroll anchoring.
- A move of 16px or less SHALL be left alone.
- A list that follows a loading or failed plan, or one with no raids left, and a list the player changed (Group by, Sort, the daily energy), SHALL take its own height.
- The page's scroll position SHALL NOT change when a shorter plan would end the page above it.

The plan SHALL take its own height again once the cards below are off the bottom of the screen both with and without the hold, when the player activates "Show all N", and when the project, plan options, Raids Filters, Group by, Sort, the daily energy or the page's width change. At the daily reset the new day's plan SHALL take its own height and Bonus raids SHALL open on its top 3 again, while an open battle dialog or material drawer stays open.

#### Scenario: A sync removes raided nodes

- **GIVEN** a phone with the end of Today's plan and the Bonus raids card on screen
- **WHEN** a sync lands and three nodes leave the plan
- **THEN** the Bonus raids card stays where it is, and the plan card keeps the freed height below its last row

#### Scenario: A sync reaches the energy limit

- **GIVEN** a phone with the Bonus raids and Shop recommendations cards on screen below the plan
- **WHEN** a sync lands with the daily energy spent, so every bonus raid left today takes the plan's place
- **THEN** Shop recommendations stays where it is, and the list shows its first rows with "Show all N" at its end

#### Scenario: Showing the whole list

- **GIVEN** a list shortened this way
- **WHEN** the player activates "Show all N"
- **THEN** every row is shown, the cards below move down, and focus is on the first row that was hidden

#### Scenario: Tabbing past the end of a shortened list

- **GIVEN** a list shortened this way
- **WHEN** a keyboard user tabs from its last visible row to the next one
- **THEN** the whole list is shown, with that row focused and in view

#### Scenario: Bonus raids appears

- **GIVEN** a plan with no Bonus raids card below it
- **WHEN** a sync adds the Bonus raids card and leaves the plan as it was
- **THEN** the plan is still shown in full

#### Scenario: Nothing below is on screen

- **GIVEN** the plan reaches below the bottom of the screen
- **WHEN** a sync makes it longer
- **THEN** it takes its own height at once, with no "Show all N"

#### Scenario: Left open overnight

- **GIVEN** an installed app left open on Today, with most of the plan raided
- **WHEN** the player opens it again after the daily reset
- **THEN** the new day's plan is shown in full
