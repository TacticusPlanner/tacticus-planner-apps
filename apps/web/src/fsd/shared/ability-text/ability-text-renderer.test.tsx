import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import i18next from "i18next"
import { I18nextProvider, initReactI18next } from "react-i18next"
import { describe, expect, it } from "vitest"
import { factionIcon } from "@workspace/game-catalog"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

import enKeywords from "../../../../public/locales/en/gameKeywords.json"
import { required } from "../lib"
import { AbilityText } from "./ability-text-renderer"

const SUPPRESSES = 'It <style="Debuff_Pinned">Suppresses</style> the target.'

async function renderText(
  text: string,
  {
    keywords = enKeywords,
    explainTerms,
  }: { keywords?: object | null; explainTerms?: boolean } = {}
) {
  const i18n = i18next.createInstance()
  await i18n.use(initReactI18next).init({
    lng: "en",
    // Without `keywords` the namespace settles with no resources: a failed download.
    resources: { en: keywords ? { gameKeywords: keywords } : {} },
    react: { useSuspense: false },
  })
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nextProvider i18n={i18n}>
        <TooltipProvider>
          <AbilityText
            text={text}
            level={1}
            variables={{ dmg: [120] }}
            rarity="Common"
            unitName="Forgefiend"
            explainTerms={explainTerms}
          />
        </TooltipProvider>
      </I18nextProvider>
    </QueryClientProvider>
  )
}

const focus = (element: HTMLElement) => act(() => element.focus())

describe("AbilityText terms", () => {
  it("opens the game's name and description on focus and closes on Escape", async () => {
    await renderText(SUPPRESSES)
    const term = screen.getByRole("button", { name: "Suppresses" })
    focus(term)
    const tooltip = screen.getByRole("tooltip")
    expect(tooltip).toHaveTextContent("Suppressed")
    expect(tooltip).toHaveTextContent(/deal -30% Damage, have -1 Movement/)
    expect(term).toHaveAccessibleDescription(/Suppressed units/)

    fireEvent.keyDown(term, { key: "Escape" })
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
  })

  it("opens on a tap", async () => {
    await renderText(SUPPRESSES)
    const term = screen.getByRole("button", { name: "Suppresses" })
    fireEvent.pointerDown(term, { pointerType: "touch" })
    fireEvent.focus(term)
    fireEvent.click(term)
    expect(screen.getByRole("tooltip")).toBeInTheDocument()
  })

  it("colours the terms inside a description without making them open", async () => {
    await renderText(SUPPRESSES)
    focus(screen.getByRole("button", { name: "Suppresses" }))
    const tooltip = screen.getByRole("tooltip")
    expect(tooltip).toHaveTextContent("Overwatching")
    expect(within(tooltip).queryByRole("button")).not.toBeInTheDocument()
    expect(document.body).not.toContainHTML("border-bottom")
    expect(screen.getAllByRole("button")).toHaveLength(1)
  })

  it("fills a damage type's pierce ratio in", async () => {
    await renderText('<style="DMG_Flame">{[dmg]} Flame Damage</style>')
    focus(screen.getByRole("button", { name: /Flame Damage/ }))
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "25% pierce ratio. Sets target hex on Fire"
    )
  })

  it("explains a linked term by its link, headed by its own wording", async () => {
    await renderText(
      'Gains <link="tooltip:Keywords/Lifewards"><style="KEY">Lifewards</style></link>.'
    )
    focus(screen.getByRole("button", { name: "Lifewards" }))
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      /Lifewards.*Celestine/
    )
  })

  it.each([
    ["a plain stat", '<style="Stat_Damage">+20 Damage</style>'],
    ["a faction name", '<style="Faction_Orks">Grot</style>'],
    [
      "a unit name in a term's style",
      '<style="MoW"><style="Faction_BlackLegion">Forgefiend</style></style>',
    ],
    ["the unit's own name", '<style="Character">{[UnitName]}</style>'],
    ["a term the game does not describe", '<style="KEY">Unknown</style>'],
    [
      "a unit name in a term's style with no faction",
      '<style="Summon">Ork Boyz</style>',
    ],
  ])("leaves %s alone", async (_, text) => {
    const { container } = await renderText(text)
    expect(container).toHaveTextContent(/\S/)
    expect(container).not.toContainHTML("border-bottom")
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("explains a style's own word where it also wraps unit names", async () => {
    await renderText('Friendly <style="Summon">Summons</style> move.')
    focus(screen.getByRole("button", { name: "Summons" }))
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      /Summon.*Moves and attacks automatically/
    )
  })

  it("lists an alliance's factions with their icons", async () => {
    await renderText('A <style="Aliance_Chaos">Chaos</style> unit.')
    focus(screen.getByRole("button", { name: "Chaos" }))
    const popup = screen.getByRole("tooltip")
    expect(popup).toHaveTextContent("Black Legion, Death Guard")
    expect(popup).not.toHaveTextContent("<style")
    for (const id of ["BlackLegion", "DeathGuard"])
      expect(popup).toContainHTML(required(factionIcon(id), id))
  })

  it("never nests one term in another", async () => {
    await renderText(
      '<style="Healing">heals <style="Mechanical">Mechanical</style> units</style>'
    )
    expect(screen.getAllByRole("button")).toHaveLength(1)
    // Opened, its heading repeats those words (Healing has no name of its own): still one term.
    focus(screen.getByRole("button"))
    const tooltip = screen.getByRole("tooltip")
    expect(tooltip).toHaveTextContent("heals Mechanical units")
    expect(within(tooltip).queryByRole("button")).not.toBeInTheDocument()
    expect(screen.getAllByRole("button")).toHaveLength(1)
  })

  it("explains a term inside a run the game does not describe", async () => {
    await renderText(
      '<style="KEY">gets <style="Debuff_Pinned">Suppressed</style></style>'
    )
    expect(screen.getAllByRole("button")).toHaveLength(1)
    expect(screen.getByRole("button")).toHaveTextContent("Suppressed")
  })

  it("reads as plain text when the descriptions failed to load", async () => {
    const { container } = await renderText(SUPPRESSES, { keywords: null })
    expect(container).toHaveTextContent("It Suppresses the target.")
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("explains nothing with explainTerms off, and keeps the plain underline", async () => {
    const { container } = await renderText(SUPPRESSES, { explainTerms: false })
    expect(container).toContainHTML("border-bottom")
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
