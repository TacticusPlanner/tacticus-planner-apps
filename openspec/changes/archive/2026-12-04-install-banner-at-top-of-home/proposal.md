## Why

Home's install card sat between the dashboard widgets and the Events calendar, styled as its own card, so it read as page content rather than a notice. Home's other dismissable notices (V2 survey, What's new, promo codes) are info banners at the top of the page.

## What Changes

- The install card becomes an info banner in Home's banner stack at the top of the page, after the promo code banners and before Right now.
- It uses the same layout as the other banners: icon, title, text, one action (Install or Show me how) and a dismiss (X) button in the corner. The Not now and Got it buttons are replaced by that X.

## Impact

- `apps/web`: `widgets/app-install/ui/install-app-card.tsx`, `pages/home/ui/home-page.tsx`, `appInstall.card` strings in en, de, es, fr.
- The card still appears only once the browser offers its install prompt, so on Chromium it can now push the top of Home down a moment after load.
