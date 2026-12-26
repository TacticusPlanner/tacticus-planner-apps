## Why

The game's progress file holds the live Guild War: the player's tokens and used units, both guilds' front lines (every defender lineup, capped, with HP), who cleared which slot, and the exact board of each zone. Guild War Offense is logged by hand today. Severyn approved an MVP that lets Offense fill itself in from Tacticus Planner Link ("Auto mode") and shows the war map from the file (plan: https://claude.ai/artifact/UAjAgCVm3QuEQggzY5P5UC, section "MVP: Offense Auto mode").

Companion change: `link-sync-guild-war` in `tacticus-planner-api` (the `guildWar` section of `link/sync`, synced wars and won attacks). It applies first; this change pins its OpenAPI.

## What Changes

- `@workspace/link-extractor` reads the live `guildWar` event: a `guildWar` section to send (war id, window, level, tokens left, units used, the enemy slots the player cleared) and a local war map (both front lines) that is never sent. The player is found among their guild's members by the file's player name. Fixtures carry no real player names or ids.
- The Link sync resolves the war's season from the catalog (the season whose map pool holds the file's boards, the calendar's season first) and sends the section.
- Guild War Offense gets an Auto / Manual switch on Windows, behind `VITE_TACTICUS_LINK`. Turning Auto on opens the Link dialog; in Auto the page syncs on open and on tab focus, shows "Synced N min ago · Sync now", reads the level, tokens used and used units from the sync, hides Start new war, shows won attacks from the game, and counts attacks the log lacks. When Link is not running the page works as Manual and keeps Auto saved.
- A War map section on Offense shows both front lines from the last synced file on this device: each zone's beaten slots, hidden enemy zones, and per zone its buffs and every slot's lineup and state (beaten, beaten by you, in battle, attempts). A My defense block shows how the player's own lineups held.
- When logging an attack's map, the zone's board from the file is marked "This war's map" and one tap picks it.

## Capabilities

### Modified Capabilities

- `link-sync`: the `guildWar` section and the local war map.
- `guild-war-offense`: Auto mode, the War map, My defense.

## Impact

- `packages/link-extractor`, `features/player-data-sync`, `pages/guild-war`, locales (en, de, fr, es). OpenAPI re-pinned to the API change.
- The local war map lives in local storage on the device that synced; other devices see the synced war (counts and won attacks) through the API only.
