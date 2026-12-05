## Why

Home's install card sat between the dashboard widgets and the Events calendar, styled as its own card, so it read as page content rather than a notice. Home's other dismissable notices (V2 survey, What's new, promo codes) are info banners at the top of the page. On desktop the banner is not needed at all: installing is a rarer, deliberate step there, better reached from navigation search.

## What Changes

- On phones, the install card becomes an info banner in Home's banner stack at the top of the page, after the promo code banners and before Right now. It uses the same layout as the other banners: icon, title, text, one action (Install or Show me how) and a dismiss (X) button in the corner. The Not now and Got it buttons are replaced by that X.
- On desktop, Home no longer shows the install banner.
- Navigation search gets an Install app quick action for signed-in users, shown wherever the account menu's Install app row is. It opens the same install guide. Install analytics report it as source `search`.

## Impact

- `apps/web`: `widgets/app-install` (card, guide hook, guide request), `pages/home/ui/home-page.tsx`, `app/layout/use-quick-actions.ts`, `app/providers/auth-control.tsx`, `shared/analytics` event types, strings in en, de, es, fr.
- On phones the banner still appears only once the browser offers its install prompt (Android Chrome), so it can push the top of Home down a moment after load.
