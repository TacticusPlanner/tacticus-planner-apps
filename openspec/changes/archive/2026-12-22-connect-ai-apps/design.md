## Context

The API's metadata names `/connect` as the OAuth authorization endpoint, so an AI app opens it in the player's browser with its request in the query. The page passes the query to the API unread; the API checks it and says what it asks for.

## Decisions

### The page stands outside the app shell

Like account setup: the player came from another app to answer one question, often in a small in-app browser. Navigation, sync status and dialogs would only distract. It uses the same guards as setup, so a signed-out player signs in and comes back to the same address.

### Onboarding first

An account without a synced roster has nothing to share, so the onboarding gate applies here too. The request itself has no time limit, but an app may stop waiting; the player then starts again there.

### Leaving with the answer

Both answers return an address and the page navigates to it, so the app hears about a refusal too. The page cannot build that address itself.

### Where the app runs is always shown

The page names the host the answer goes to. For an app on the player's own computer it says that instead, because `localhost` means little to a player and any program there could be the one asking.
