## Decisions

D1. Rank-ups only (Severyn). A prep row ranks one unit up within its current rarity: up to the lower of the rarity's top rank and the tier's cap rank, so it only helps tiers whose cap rank is above the unit's rank (mostly Legendary and Mythic). Ascension and unlocks are out.

D2. One row per unit, at the lowest rank that clears as many battles as its highest useful rank, sorted by points added, then battles, then fewest ranks. A battle counts when no team clears it now and a team clears it with the rank-up (with or without objectives, as the projection reads it). Points are the estimate's full-clear points.

D3. The planner (`createQuestPlanner`) caches each tier's candidates and each battle's enemy power, and re-plans a battle with one unit's rank overridden (no applied upgrades). Rank-ups are computed on demand, once per plan.

D4. Farming days reuse the wizard's estimator, moved to `features/upgrade-farming` (pages cannot import each other; features can't import features, so the Quest page composes it). The deadline is the shown run's start (its end while it runs); a chain ready after it is flagged.

D5. Add goal opens the shared Create goal sheet with a Rank goal to the row's rank; an in-flight Rank goal of that unit that already reaches it shows Open goal.

D6. Manual tracking is one section at the end of the page (full width under the two columns on desktop). A battle picked from it scrolls the desktop detail column into view.
