## Why

Guild Raids shows which curated teams the player can field, but not how hard each of their heroes hits the live boss. Replay RNG logs (170 Guild Raid replays) pin down the per-hit rule: crit damage joins the ±20% roll before armour, the hit never drops below the weapon's pierce share, block damage comes off last, and crits and blocks chain (a hit can only crit, or be blocked, if the hit before it did). With the boss's armour and block from the catalog, that is enough to rank heroes per boss, show who barely gets past its armour, and say when another crit item hits this boss harder.

## What Changes

- Guild Raids gets a "Your damage per attack" section below Meta readiness: each synced hero's expected damage per normal attack against the boss or one of its primes (a Boss / prime toggle), best weapon first, items included.
- The boss's armour and block come from its catalog step at the guild's live step, lowered by the primes' active `bossStat…Decrease` modifiers.
- Each hero shows "Barely past armor" or "Under armor" when its rolls sit at or below the armour breakpoint, "Block −N%" for what the target's blocks take, and "<crit item>: +N%" when another crit item of the same rarity adds at least 5% on this target.
- A closed "How damage is worked out" note explains the rule and what is left out (abilities, buffs, team effects).

## Capabilities

### New Capabilities

- `guild-raid-damage`: per-hero damage estimates against the live Guild Raid boss and primes.

## Impact

- `packages/game-domain`: new `attack-damage` (`expectedAttackDamage`, `armourMargin`); `characterCombatStats` in `unit-power`.
- `apps/web`: `shared/unit-power` (`characterCombatStatsAt`), `entities/raid-boss` exports `computeStatAdjustments`, `pages/dailies` Guild Raids model (`damage/`) and UI, `dailies.guildRaids.damage` copy in every locale. No API change.
