## Why

The companion API change `guild-raid-access` lets a guild decide how much of its stored raid hits each role reads, and lets each player keep their raid readiness to themselves. Leaders need a place to set those levels, every member needs to see what they get, and the privacy page must stop promising that guildmates never see each other's hits.

## What Changes

- A Raid access card in Guild Settings shows every linked member the Officer and Member levels and their own access. Confirmed Leaders and Co-Leaders can change both levels. Giving Members Whole guild asks first.
- A Raid readiness switch in Guild Settings lets each player keep their raid tokens and bomb readiness from the guild. It starts on (shared) and saves the `GuildRaidHideReadiness` preference.
- The privacy page says who in a guild can read whose raid hits, what the defaults are, that unconfirmed accounts see only guild totals, that a team used by fewer than three players is not shown, and how to keep readiness private.
- Guild Settings' tour gains steps for both new parts.
- The contract is pulled from the API change. The hits and summary reads arrive only as generated types; Slice 5 adds their requests.
- **BREAKING (privacy)**: the notice now says guildmates may read another member's hits, as far as the guild allows.

## Capabilities

### New Capabilities

- `guild-raid-access-settings`: the Raid access card and the Raid readiness switch in Guild Settings.

### Modified Capabilities

- `privacy-policy`: the notice describes raid access levels and the readiness opt-out.

## Impact

- `entities/guild` gains the access fields and the `PUT guild/raid-access` request. A new feature, `features/guild-raid-access`, holds the card. The switch reuses `entities/planning-setting`'s preference helpers.
- Locales en, de, es and fr (`common` and `privacy`).
- **Builds on** `guild-raid-members`, whose privacy text this extends; that change is archived first.
- **Companion**: API change `guild-raid-access`, which merges first. The Guild Performance tabs that read the hits and the summary are Slices 5 and 6.
