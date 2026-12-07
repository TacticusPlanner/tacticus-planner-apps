# legendary-event-share-image Specification

## Purpose

A read-only image of a Legendary Event's progress, in battle order, and its teams, which players preview on the event page and then share, copy or download.

## Requirements

### Requirement: Share image entry point

The event page SHALL show a Share image button beside the plan entry once the event has a synced lane or a saved team, and SHALL hide it otherwise. The button SHALL open a dialog (a centered dialog at or above 768px, the bottom sheet below) with a preview of the share image, a Progress switch and a Teams switch. A switch SHALL start on when its part has data and SHALL be disabled when it has none.

#### Scenario: Nothing to share

- **GIVEN** a signed-out player with no synced progress
- **WHEN** the event page renders
- **THEN** no Share image button shows

#### Scenario: Switching a part off

- **GIVEN** the share dialog with progress and teams
- **WHEN** the player turns Teams off
- **THEN** the preview keeps every lane's battles and shows no team

### Requirement: Share image progress in battle order

The share image SHALL show the event's name and its points over every synced lane, then each lane in lane order with its points earned of the maximum and every battle in battle order, each row with one cell per column (defeat-all, then the objectives) and its points. A fully cleared battle SHALL stay in its place, tinted and ticked, never moved below the others. A lane without a synced record SHALL say so.

#### Scenario: Cleared battle stays in order

- **GIVEN** Lysander Alpha with battle 2 fully cleared and battle 1 not
- **WHEN** the share preview renders
- **THEN** Alpha lists every battle from 1 in order, battle 2 marked fully cleared in second place

### Requirement: Share image teams

Each lane SHALL list its saved teams in stored order with the team's name, its depth for the current run ("Battles 1–N": the manual depth, else the estimate), its covered objectives, then its members and its reserve. Each unit SHALL show its portrait, rarity badge, rank, stars and active and passive levels, or "Locked" when the player does not own it.

#### Scenario: A team's units

- **GIVEN** an Alpha team "Flyers" with a Gold 1 legendary unit at active 40 and passive 35, two units the player does not own and a reserve, depth 6 this run
- **WHEN** the share preview renders
- **THEN** the team reads "Flyers", "Battles 1–6", then four unit tiles: the first with its rank, rarity, stars and "A40 P35", the next two "Locked", and the reserve under a "Reserve" label

### Requirement: Share image look

The share image SHALL be drawn in the page's theme (light or dark). Its lanes SHALL sit side by side when the dialog is wide and stack on a phone.

#### Scenario: Phone

- **GIVEN** a phone
- **WHEN** the share preview renders
- **THEN** the lanes stack, Alpha first

### Requirement: Share image actions

The dialog SHALL offer Download always, Copy image where the clipboard takes images, and Share where the browser's share sheet takes image files (Share is then the primary action). Each SHALL export the preview as a PNG at twice its size named `<event id>-legendary-event.png`. A failed export SHALL show a toast.

#### Scenario: Phone with Web Share

- **GIVEN** a phone browser that shares image files
- **WHEN** the player presses Share
- **THEN** the share sheet opens with the PNG and nothing downloads

#### Scenario: Desktop without Web Share

- **GIVEN** a browser without file sharing
- **WHEN** the dialog opens
- **THEN** Download is the primary action, and pressing it saves the PNG

### Requirement: Share sheet opens during the press

The PNG SHALL render when the preview shows and again when it changes, so Share can open the sheet during the press. When the browser refuses the sheet because the press expired, a toast SHALL ask the player to tap Share again. Closing the share sheet SHALL not be an error.

#### Scenario: Image still rendering

- **GIVEN** the player presses Share before the image is ready and the browser refuses the late sheet
- **WHEN** the image finishes
- **THEN** a toast reads "The image is ready. Tap Share again."
