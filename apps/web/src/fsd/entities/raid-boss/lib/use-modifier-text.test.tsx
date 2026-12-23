import { renderHook } from "@testing-library/react"
import i18next from "i18next"
import { I18nextProvider, initReactI18next } from "react-i18next"
import { describe, expect, it } from "vitest"

import deAbilities from "../../../../../public/locales/de/raidBossAbilities.json"
import deModifiers from "../../../../../public/locales/de/raidBossModifiers.json"
import enAbilities from "../../../../../public/locales/en/raidBossAbilities.json"
import enModifiers from "../../../../../public/locales/en/raidBossModifiers.json"
import { modifierIcon } from "./modifier-icon"
import { useModifierText } from "./use-modifier-text"

type Row = [
  type: string,
  target: string,
  subtarget: string | undefined,
  amount: number,
  english: string,
]

// Every kind of modifier in the game data (guildBoss/modifiers.json).
const ROWS: Row[] = [
  ["bossStatPctDecrease", "dmg", undefined, 15, "Damage -15%"],
  [
    "bossStatPctDecrease",
    "critDmg",
    undefined,
    25,
    "Crit Damage reduced by 25%",
  ],
  ["bossStatPctDecrease", "fixedArmor", undefined, 10, "Armour -10%"],
  ["bossStatDecrease", "blockChance", undefined, 15, "Block Chance -15%"],
  [
    "bossStatDecrease",
    "critChance",
    undefined,
    10,
    "Crit Chance reduced by 10%",
  ],
  ["bossStatDecrease", "hits", undefined, 1, "Hits -1"],
  ["bossStatDecrease", "movement", undefined, 1, "Movement -1"],
  [
    "bossAbilityAllStatsPctDecrease",
    "SpawnTermagants",
    undefined,
    15,
    "Termagants spawned by Tervigon now have -15% Health, Damage and Armour",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "SpawnTermagants2",
    undefined,
    15,
    "Termagants spawned by Tervigon now have -15% Health, Damage and Armour",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "SpawnTermagants3",
    undefined,
    15,
    "Termagants spawned by Tervigon now have -15% Health, Damage and Armour",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "CallRipperSwarms",
    undefined,
    25,
    "Ripper Swarms spawned by Tervigon now have -25% Health, Damage and Armour",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "CallRipperSwarms2",
    undefined,
    25,
    "Ripper Swarms spawned by Tervigon now have -25% Health, Damage and Armour",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "CallRipperSwarms3",
    undefined,
    25,
    "Ripper Swarms spawned by Tervigon now have -25% Health, Damage and Armour",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "MassiveScythingTalons",
    undefined,
    20,
    "Massive Scything Talons now deal -20% Damage to the enemy units adjacent to its main melee target and to the Tervigon",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "StranglethornCannon",
    undefined,
    25,
    "The Stranglethorn Cannon now deals -25% Damage",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "PrehensilePincerTail",
    undefined,
    25,
    "The Prehensile pincer tail now deals -25% Damage",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "BloodRunsAngerRisesWarCallsReworked",
    undefined,
    15,
    "Guardians spawned by Tervigon now have -15% Health, Damage and Armour",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "GazeOfMagnus",
    undefined,
    20,
    "Gaze of Magnus -20% Damage",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "BladeOfMagnus",
    undefined,
    25,
    "Blade of Magnus -25% Damage",
  ],
  [
    "bossAbilityAllStatsPctDecrease",
    "TargetLock",
    undefined,
    15,
    "Target Lock -15% Damage",
  ],
  [
    "bossAbilityConstantDecrease",
    "AnnihilatorBeam",
    "nrOfTargets",
    2,
    "Annihilator Beam -2 hexes",
  ],
  [
    "bossAbilityConstantDecrease",
    "NovaCharge",
    "nrOfTargets",
    2,
    "Nova Charge -2 hexes",
  ],
  [
    "bossAbilityConstantDecrease",
    "NeedsMoreDakka",
    "nrOfHits",
    2,
    "Needs More Dakka! -2 hits",
  ],
  [
    "bossAbilityConstantDecrease",
    "ProperKilly",
    "nrOfHits",
    1,
    "Proper Killy -1 hits",
  ],
  [
    "bossAbilityConstantDecrease",
    "ArchContaminator",
    "nrOfHits",
    2,
    "Arch-Contaminator -2 hits",
  ],
  [
    "bossAbilityConstantDecrease",
    "Fealty",
    "nrOfHits",
    2,
    "Fealty scores 2 fewer hits",
  ],
  [
    "bossAbilityConstantDecrease",
    "DaGreatWaaagh",
    "nrOfSummons",
    2,
    "Da Great Waaagh! -2 Ork Boyz",
  ],
  [
    "bossAbilityConstantDecrease",
    "DeathScream",
    "stunChance",
    100,
    "Death Scream no longer stuns",
  ],
  [
    "bossAbilityConstantDecrease",
    "LivingBatteringRam",
    "stunChance",
    100,
    "Living Battering Ram no longer stuns",
  ],
  [
    "bossAbilityConstantDecrease",
    "HostOfPlagues",
    "chance",
    30,
    "Host Of Plagues -30% Chance",
  ],
  [
    "bossAbilityConstantDecrease",
    "MoltenForm",
    "dmgPctReduction",
    33,
    "Molten Form damage reduction decreased",
  ],
  [
    "bossAbilityConstantIncrease",
    "ProphetOfGorkAndMork",
    "nrOfAttacks",
    2,
    "Prophet of Gork and Mork +2 attacks",
  ],
  [
    "bossAbilityConstantIncrease",
    "RevoltinglyResilient",
    "nrOfHits",
    1,
    "Revoltingly Resilient +1 start hits",
  ],
  [
    "bossAbilityConstantIncrease",
    "SelfRepairMechanism",
    "nrOfRounds",
    1,
    "Self Repair Mechanism begins 1 round later",
  ],
  [
    "bossAbilityConstantIncrease",
    "SelfRepairMechanismReworked",
    "nrOfRounds",
    1,
    "Self-Repair Mechanism begins 1 round later",
  ],
  [
    "bossAbilityVariablePctDecrease",
    "InvocationOfMachineVengeance",
    "summonHp,summonDmg,summonArmor",
    15,
    "Summoned Tech-priest Enginseers now have -15% Health, Damage and Armour",
  ],
  [
    "bossAbilityVariablePctDecrease",
    "ArcScourge",
    "minDmg,maxDmg",
    30,
    "Arc Scourge -30% Damage",
  ],
  [
    "bossAbilityVariableDecrease",
    "TreasonOfTzeentch",
    "hpPct",
    25,
    "Treason of Tzeentch copies -25% Health",
  ],
  [
    "bossAbilityVariableDecrease",
    "GunnersKillOnSight",
    "nrOfCrits",
    1,
    "Gunners, Kill on Sight! needs 1 less Crit to end",
  ],
  [
    "bossAbilityVariableIncrease",
    "TheEmperorsShield",
    "nrOfAttacks",
    1,
    "The Emperor's Shield requires 1 additional hit",
  ],
  [
    "bossAbilityVariableIncrease",
    "WeakerRearArmour",
    "extraCritChance",
    10,
    "Weaker Rear Armour increases Crit Chance by 10%",
  ],
  [
    "unitStatPctDecrease",
    "GuildBoss3Minion1NecroMesophet",
    "hp",
    30,
    "Mesophet Health -30%",
  ],
  [
    "unitStatPctDecrease",
    "GuildBoss3Minion2NecroHapthatra",
    "hp",
    50,
    "Hapthatra Health -50%",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss6Npc1TyranHormagaunt",
    3,
    "3x Hormagaunt removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss6Npc5TyranBarbgaunt",
    1,
    "1x Barbgaunt removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss7Npc1AstraGuardsman",
    4,
    "4x Cadian Guardsman removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss7Npc4Mortar",
    1,
    "1x Cadian Mortar Team removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss8Npc1EldarGuardian",
    3,
    "3x Guardian removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss8Npc2EldarWarlock",
    1,
    "1x Warlock removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss9Npc3ThousRubricMarine",
    1,
    "1x Rubric Marine removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss9Npc4ThousTerminator",
    1,
    "1x Scarab Occult Terminator removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss10Npc2AdmecElectropriest",
    1,
    "1x Electro-priest removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss11Npc3TauDroneShield",
    1,
    "1x Shield Drone removed from battle",
  ],
  [
    "unitAmountDecrease",
    "unitId",
    "GuildBoss12Npc2DarkaHellblaster",
    1,
    "1x Hellblaster removed from battle",
  ],
]

const effectOf = ([type, target, subtarget, amount]: Row) => ({
  type,
  target,
  subtarget,
  amount,
  bossUnitSetId: "GuildBoss1Boss1TyranTervigonLeviathan",
})

async function modifierText(lng: "en" | "de") {
  const instance = i18next.createInstance()
  await instance.use(initReactI18next).init({
    lng,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    resources: {
      en: { raidBossAbilities: enAbilities, raidBossModifiers: enModifiers },
      de: { raidBossAbilities: deAbilities, raidBossModifiers: deModifiers },
    },
  })
  const { result } = renderHook(() => useModifierText(), {
    wrapper: ({ children }) => (
      <I18nextProvider i18n={instance}>{children}</I18nextProvider>
    ),
  })
  return result.current
}

describe("useModifierText", () => {
  it("has the game's text for every kind of modifier", async () => {
    const text = await modifierText("en")
    expect(ROWS.map((row) => text(effectOf(row)))).toEqual(
      ROWS.map((row) => row[4])
    )
  })

  it("uses the game's text and unit names of the user's language", async () => {
    const text = await modifierText("de")
    expect(text(effectOf(ROWS[0]!))).toBe("Schaden -15\u00A0%")
    expect(
      text(
        effectOf([
          "unitAmountDecrease",
          "unitId",
          "GuildBoss6Npc1TyranHormagaunt",
          3,
          "",
        ])
      )
    ).toContain("Hormagant")
  })

  it("names the ability and the amount for a modifier without a game text", async () => {
    const text = await modifierText("en")
    expect(
      text(
        effectOf([
          "bossAbilityVariablePctDecrease",
          "ArcScourge",
          "range",
          10,
          "",
        ])
      )
    ).toBe("Arc Scourge -10%")
  })
})

// The shipped images as URL paths, the form the icon helpers return.
const shippedImages = new Set(
  Object.keys(
    import.meta.glob("/public/game_catalog/**/*.webp", { query: "?url" })
  ).map((path) => path.replace(/^\/public/, ""))
)

describe("modifierIcon", () => {
  it("has a shipped icon for every kind of modifier", () => {
    const missing = ROWS.filter((row) => {
      const icon = modifierIcon(effectOf(row))
      return !icon || !shippedImages.has(icon)
    })
    expect(missing).toEqual([])
  })
})
