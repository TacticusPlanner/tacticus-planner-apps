## Why

Campaigns are now in the Library, but navigation search only finds the Campaigns page, not a campaign like
"Indomitus Elite" or "Dark Angels Extremis". On the Campaigns list the winged Elite and Extremis icons also look smaller
than the round Standard and Mirror ones, because they are wider and shrink to fit a square box.

## What Changes

- Navigation search lists campaigns (one per tier, as the Campaigns Library lists them) in their own group; choosing
  one opens the campaign's page.
- Campaign icons on the Campaigns list and campaign header sit in a 4:3 box one icon high, so every icon fills the same
  height.
- The Dark Angels Extremis curated icon loses its transparent padding.

## Impact

- Specs: `app-navigation` (entities search), `campaign-library` (list cards).
- Code: `app/layout` entity search index and palette, `pages/library` campaigns, `useCampaignDisplay` (non-suspending
  option), analytics `itemKind`.
