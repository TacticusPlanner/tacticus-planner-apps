const TRAIT_VARIABLE_MAP = {
  ActOfFaith: {
    extraCritChance: "actOfFaithExtraCritChance",
    extraCritDmgPct: "actOfFaithExtraCritDmgPct",
  },
  BattleFatigue: {
    chance: "battleFatigueChance",
    chance_2: "battleFatigueChance_2",
  },
  BeastSlayer: {
    extraDmgPct: "beastSlayerExtraDmgPct",
    blockChance: "beastSlayerBlockChance",
  },
  BeastSnagga: {
    extraDmgPct: "beastSnaggaDmgBonus",
    blockChance: "beastSnaggaBlockChance",
    blockDmgPct: "beastSnaggaDmgAsMaxHpPct",
  },
  BlessingsOfKhorne: {
    extraDmgPct: "blessingsOfKhorneExtraDmgPct",
    dmgPctReduction: "blessingsOfKhorneDmgPctReduction",
    nrOfHeroes: "blessingsOfKhorneMaxDefeatedUnits",
  },
  BossAdjutant: {
    damagePctReduction: "bossAdjutantDmgReductionPct",
    damagePct: "bossAdjutantDmgPct",
  },
  CloseCombatWeakness: {
    dmgPctReduction: "closeCombatWeaknessMeleeDmgPctReduction",
    dmgPctReduction_2: "closeCombatWeaknessRangeDmgPctReduction",
  },
  ContagionsOfNurgle: {
    armorReduction: "contagionsOfNurgleArmorOneAura",
    armorReduction2: "contagionsOfNurgleArmorTwoOrMoreAuras",
  },
  CrushingStrike: { extraDmgPct: "crushingStrikeExtraDmgPct" },
  Daemon: {
    blockChance: "daemonBlockChance",
    blockDmgPct: "daemonBlockDamagePercentage",
  },
  Dakka: { extraHit: "dakkaExtraHits" },
  Diminutive: { hitsReduction: "diminutiveHitReduction" },
  Emplacement: {
    damageModifier: "emplacementMeleeDmgModifier",
    damageModifier_2: "emplacementRangedDmgModifier",
  },
  GetStuckIn: {
    chance: "getStuckInChance",
    chance_2: "getStuckInChance_2",
  },
  HeavyWeapon: { extraDmgPct: "heavyWeaponExtraDmg" },
  LetTheGalaxyBurn: { chance: "LetTheGalaxyBurnChancePct" },
  LivingMetal: { hpPct: "livingMetalHp" },
  MartialKatah: {
    dmgReductionPct: "martialKatahDmgReductionPct",
    extraDmgPct: "martialKatahExtraDmgPct",
  },
  Parry: { hitsReduction: "parryHitReduction" },
  PrioritisedEfficiency: {
    extraDmgPct: "prioritisedEfficiencyExtraDmgPct",
    dmgReductionPct: "prioritisedEfficiencyDmgReductionPct",
  },
  Psyker: { extraDmgPct: "psykerExtraDmg" },
  PutridExplosion: { extraDmgPct: "putridExplosionDmgPct" },
  RangedSpecialist: { extraDmgPct: "rangedSpecialistDmgPct" },
  RapidAssault: { extraDmgPct: "rapidAssaultExtraDmgPct" },
  ShadowInTheWarp: {
    range: "shadowInTheWarpRange",
    dmgPct: "shadowInTheWarpDmgModifier",
  },
  TerminatorArmour: { dmgPctReduction: "terminatorArmourDmgReduction" },
  Terrifying: { defensePct: "terrifyingDefensePct" },
  ThrillSeekers: {
    nrOfRounds: "thrillSeekersNrOfRounds",
    extraCritChance: "thrillSeekersExtraCritChance",
  },
}

// Trait descriptions carry `{[varName]}` placeholders whose values come from global game constants
// (traits do not level, so each resolves to a single-element array). Build-time only, so shipped app
// code reads already-resolved values. They come from the game's `globalValues.traitVariables`, plus
// three of its top-level values under V1's names; the game config has no source for the last three,
// which keep V1's values.
/** From the game's `globalValues.json`: a function giving a trait's `{[variable]}` values. */
export function traitVariablesFrom(globalValues) {
  const TRAIT_GLOBAL_VARIABLES = {
    ...globalValues.traitVariables,
    battleFatigueChance: globalValues.battleFatigueFleeChance,
    battleFatigueChance_2: globalValues.battleFatigueFleeChanceOverkill,
    terrifyingDefensePct: globalValues.terrifyingBonus,
    damagedMachineDestroyChanceIncrease: 50,
    actOfFaithExtraCritChance: 10,
    actOfFaithExtraCritDmgPct: 25,
  }

  return (traitId) =>
    Object.fromEntries(
      Object.entries(TRAIT_VARIABLE_MAP[traitId] ?? {}).map(
        ([variableName, globalKey]) => [
          variableName,
          [TRAIT_GLOBAL_VARIABLES[globalKey]],
        ]
      )
    )
}
