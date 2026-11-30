import { render, screen, within } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { GuildRaidDamageView } from "../../../model/guild-raids/damage/use-guild-raid-damage"
import type { HeroRaidDamage } from "../../../model/guild-raids/damage/hero-raid-damage"
import type { RaidTarget } from "../../../model/guild-raids/damage/raid-targets"

import { GuildRaidDamageRegion } from "./guild-raid-damage-region"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (typeof options?.defaultValue === "string") return options.defaultValue
      return options ? `${key}:${JSON.stringify(options)}` : key
    },
    i18n: { language: "en" },
  }),
}))

const useGuildRaidDamage =
  vi.fn<(season: unknown, key: string) => GuildRaidDamageView>()
vi.mock("../../../model/guild-raids/damage/use-guild-raid-damage", () => ({
  useGuildRaidDamage: (season: unknown, key: string) =>
    useGuildRaidDamage(season, key),
}))
vi.mock("../../../model/guild-raids/use-guild-raid-catalog", () => ({
  useGuildRaidCatalog: () => ({
    resolveName: (id: string) => `name:${id}`,
    hasName: () => true,
    resolvePortrait: () => undefined,
  }),
}))
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_type: string, id: string) => `unit:${id}`,
}))
vi.mock("@/shared/local-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/local-data")>()),
  useCatalogDataset: () => ({
    status: "ready",
    data: new Map([
      [
        "I_Crit_M001",
        { id: "I_Crit_M001", name: "Combat Knife", rarity: "Mythic" },
      ],
      [
        "I_Crit_M006",
        { id: "I_Crit_M006", name: "Bolt Pistol", rarity: "Mythic" },
      ],
    ]),
    retry: vi.fn(),
  }),
}))

const boss: RaidTarget = {
  key: "boss",
  kind: "boss",
  unitSetId: "GuildBoss11Boss1TauRiptide",
  defence: { armour: 4170, blockChance: 15, blockDamage: 1530 },
  baseArmour: 5213,
}
const prime: RaidTarget = {
  key: "prime-1",
  kind: "prime",
  unitSetId: "GuildBoss11Minion1",
  defence: { armour: 900, blockChance: 0, blockDamage: 0 },
}

function row(
  id: string,
  overrides: Partial<HeroRaidDamage> = {}
): HeroRaidDamage {
  return {
    characterId: id,
    progression: "Mythic:OneBlueStar",
    attack: { kind: "melee", damageType: "Bolter", hits: 6 },
    expected: 2118.4,
    blockLoss: 0,
    armour: "clear",
    ...overrides,
  }
}

function ready(rows: HeroRaidDamage[], target = boss): GuildRaidDamageView {
  return { status: "ready", targets: [boss, prime], target, rows }
}

describe("GuildRaidDamageRegion", () => {
  beforeEach(() => {
    useGuildRaidDamage.mockReset()
  })

  it("shows the target's armour and block and each hero's damage with its notes", () => {
    useGuildRaidDamage.mockReturnValue(
      ready([
        row("ultraInceptorSgt", {
          armour: "near",
          blockLoss: 0.083,
          swap: {
            fromItemId: "I_Crit_M006",
            toItemId: "I_Crit_M001",
            level: 10,
            gain: 0.121,
          },
        }),
        row("ultraTigurius", { expected: 900, armour: "clear" }),
      ])
    )
    render(<GuildRaidDamageRegion liveSeason={null} />)

    const defence = screen.getByTestId("guild-raid-damage-defence")
    expect(defence).toHaveTextContent(
      'guildRaids.damage.armourLowered:{"value":"4,170","base":"5,213"}'
    )
    expect(defence).toHaveTextContent(
      'guildRaids.damage.block:{"chance":15,"damage":"1,530"}'
    )

    const [first, second] = screen.getAllByTestId("guild-raid-damage-row")
    if (!first || !second) throw new Error("Expected two rows")
    expect(
      within(first).getByTestId("guild-raid-damage-value")
    ).toHaveTextContent("2,118")
    expect(first).toHaveTextContent("guildRaids.damage.notes.near")
    expect(first).toHaveTextContent(
      'guildRaids.damage.notes.blockLoss:{"percent":8}'
    )
    expect(
      within(first).getByTestId("guild-raid-damage-swap")
    ).toHaveTextContent(
      'guildRaids.damage.notes.swap:{"item":"Combat Knife","percent":12}'
    )
    expect(second).not.toHaveTextContent("guildRaids.damage.notes")
  })

  it("switches the target between the boss and its primes", async () => {
    useGuildRaidDamage.mockReturnValue(ready([row("ultraTitus")]))
    render(<GuildRaidDamageRegion liveSeason={null} />)

    expect(useGuildRaidDamage).toHaveBeenLastCalledWith(null, "boss")
    await userEvent.click(
      screen.getByTestId("guild-raid-damage-target-prime-1")
    )
    expect(useGuildRaidDamage).toHaveBeenLastCalledWith(null, "prime-1")
    expect(
      screen.getByTestId("guild-raid-damage-target-prime-1")
    ).toHaveTextContent("name:GuildBoss11Minion1")
  })

  it("lists the top ten heroes until Show all", async () => {
    useGuildRaidDamage.mockReturnValue(
      ready(
        Array.from({ length: 12 }, (_, index) =>
          row(`hero${index}`, { expected: 1000 - index })
        )
      )
    )
    render(<GuildRaidDamageRegion liveSeason={null} />)

    expect(screen.getAllByTestId("guild-raid-damage-row")).toHaveLength(10)
    await userEvent.click(screen.getByTestId("guild-raid-damage-show-all"))
    expect(screen.getAllByTestId("guild-raid-damage-row")).toHaveLength(12)
  })

  it("asks for a roster sync when the roster never synced", () => {
    useGuildRaidDamage.mockReturnValue({ status: "notSynced" })
    render(<GuildRaidDamageRegion liveSeason={null} />)

    expect(screen.getByTestId("guild-raid-damage-notSynced")).toHaveTextContent(
      "guildRaids.damage.notSynced"
    )
  })
})
