import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"

import { battleEnemyTraits } from "../battle-enemy-traits"
import type { RuleNpc } from "../home-screen-event-rules"
import type { RaidsFilterBattle } from "./raids-filters.domain"
import { raidsCampaignTypeOf } from "@/shared/lib"

/**
 * Every catalog battle as the filter matcher reads it, keyed by battle id. `npcsById` resolves the
 * enemy traits; while it is still loading (undefined) battles carry no traits.
 */
export function buildRaidsFilterBattles(
  battles: readonly CampaignBattleStorageModel[],
  definitions: readonly CampaignDefinitionStorageModel[],
  npcsById?: ReadonlyMap<string, Pick<RuleNpc, "traits">>
): Map<string, RaidsFilterBattle> {
  const releaseTypeByGroup = new Map(
    definitions.map((definition) => [
      definition.groupId,
      definition.releaseType,
    ])
  )
  return new Map(
    battles.map((battle) => [
      battle.id,
      {
        slots: battle.slots,
        alliesAlliance: battle.alliesAlliance,
        alliesFactions: battle.alliesFactions,
        enemiesAlliances: battle.enemiesAlliances,
        enemiesFactions: battle.enemiesFactions,
        enemiesTraits: npcsById ? battleEnemyTraits(battle, npcsById) : [],
        enemiesTotal: battle.enemiesTotal,
        enemiesTypes: battle.enemiesTypes,
        campaignType: raidsCampaignTypeOf(
          battle,
          releaseTypeByGroup.get(battle.campaignGroupId)
        ),
      },
    ])
  )
}
