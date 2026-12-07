## 1. Capture and export

- [x] 1.1 `captureElementPng`, `shareImageFile`, `copyImage` and their capability checks in `shared/lib/browser/image-file.ts`, with tests.
- [x] 1.2 `CaptureButton` uses `captureElementPng` and `downloadBlob`; its test updated.

## 2. Share image

- [x] 2.1 `buildShareImage` / `hasShareImageContent` view model (battle order, teams, depth), with tests.
- [x] 2.2 `EventUnitTile` (entity): portrait, rarity badge, rank, name, stars, ability levels or Locked.
- [x] 2.3 `ShareImageCard`, `ShareImageButton` and dialog with Progress / Teams switches and Share / Copy image / Download; the PNG renders ahead of the press.
- [x] 2.4 Share image button in the event header actions; en/de/es/fr copy.

## 3. Verification

- [x] 3.1 Dialog component test (preview contents, switch, download, share, copy).
- [x] 3.2 Screenshots of the preview and the exported PNG on desktop and a phone, light and dark.
