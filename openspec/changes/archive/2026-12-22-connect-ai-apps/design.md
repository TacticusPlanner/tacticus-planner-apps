## Context

An AI app opens the API's authorization address in the player's browser, which redirects to `/connect?request=…`. The value is opaque; the API says what it stands for.

## Decisions

### The page stands outside the app shell

Like account setup: the player came from another app to answer one question, often in a small in-app browser. Navigation, sync status and dialogs would only distract. It uses the same guards as setup, so a signed-out player signs in and comes back to the same address.

### Onboarding first

An account without a synced roster has nothing to share, so the onboarding gate applies here too. The request stays valid for an hour; a player who takes longer starts again in their app, and the page says so.

### Leaving with the answer

Both answers return an address and the page navigates to it, so the app hears about a refusal too. The page cannot build that address itself.

### Where the app runs is always shown

The page names the host the answer goes to. For an app on the player's own computer it says that instead, because `localhost` means little to a player and any program there could be the one asking.
