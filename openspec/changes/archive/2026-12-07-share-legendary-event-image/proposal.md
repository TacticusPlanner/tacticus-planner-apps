## Why

Players share their Legendary Event progress and teams by screenshotting the event page, but the page is laid out for planning: the run tab's progress grid moves fully cleared battles below a "N battles fully cleared" divider, so a screenshot doesn't read in battle order, and the team cards hide ascension stars behind a tooltip (UserJot: [Share LRE progress and teams as an image](https://tacticusplanner.userjot.com/board/p/share-lre-progress-and-teams-as-an-image), issue #579). Guild Raids already saves cards as images (`CaptureButton`, `modern-screenshot`); the event page gets the same capability with a layout made for sharing.

## What Changes

- A **Share image** button beside the plan entry on the event page, shown once there is a synced lane or a saved team. It opens a dialog with a preview of the share image, switches for its Progress and Teams parts, and Share (where the browser's share sheet takes image files), Copy image (where the clipboard takes images) and Download.
- The share image: the event's name and points; per lane its points and every battle in battle order (cleared battles stay in place, tinted and ticked), then its teams with their name, depth, covered objectives and each unit's rank, rarity, stars and ability levels, and the reserve. Lanes sit side by side in the wide dialog and stack on a phone. It is drawn in the page's theme.
- The PNG renders as soon as the preview shows and again when it changes, so the share sheet opens during the press.
- `captureElementPng` (shared) now backs both `CaptureButton` and the share image; it sizes the image from the element's layout box, so a dialog's open animation does not shrink it.
- The planning views are unchanged (no toggle for the cleared-battles order).

## Capabilities

### New Capabilities

- `legendary-event-share-image`: the event page's share image and its export.

## Impact

- `apps/web`: `shared/lib/browser/image-file.ts` (capture, share, copy), `shared/ui/capture-button.tsx`, `entities/legendary-event/ui/event-unit-tile.tsx`, `pages/legendary-events` (`model/legendary-event/share`, `ui/legendary-event/share`, the header actions), `legendaryEvents` locale keys in en/de/es/fr. No API change, no new dependency.
