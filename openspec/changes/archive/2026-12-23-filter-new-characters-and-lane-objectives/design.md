## Decisions

- **Icons in the table, not behind a click.** The player who asked wants to scan them across events. Two lines per cell
  is the usual case, since most events' lanes exclude an alliance.
- **One hint per lane line (desktop) or per event (phone), not per icon.** The table shows thousands of icons, and a
  tooltip on each would cost more than the icons. Desktop uses a `Tooltip` on hover; phones a `HintTrigger`, so a tap
  names the objectives.
- **In teams keeps its teams.** Its column says which lanes the unit's teams play; the objectives it counts there are the
  teams', not the unit's.
- **"New" means `addedInVersion` equals the catalog's game version, `major.minor`.** The player asked for the current
  version only, not a rolling window.
- **New characters default the unit set to All.** The usual default, In teams, would hide them: hardly any new
  character is in a team yet. A unit set the player chose is kept.
- **The master table only.** A single event's leaderboard lists its units with their objectives already.

## Risks / Trade-offs

- The table gets wider: at 1440px three event groups fit, and the rest scroll inside the table as before.
