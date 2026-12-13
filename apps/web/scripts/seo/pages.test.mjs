import { describe, expect, it } from "vitest"

import {
  buildRoutes,
  campaignLabel,
  llmsFullTxt,
  llmsTxt,
  robotsTxt,
  routeFile,
  routeHtml,
  sitemapXml,
} from "./pages.mjs"

const site = "https://new.tacticusplanner.app"

const catalog = {
  characters: [
    {
      id: "astarCyrus",
      name: "Cyrus",
      faction: "AdeptusAstartes",
      alliance: "Imperial",
      initialRarity: "Epic",
      health: 80,
      damage: 28,
      armour: 20,
      meleeDamage: "Bolter",
      meleeHits: 3,
      rangedDamage: "Bolter",
      rangedHits: 3,
      rangeDistance: 3,
      movement: 3,
      traits: ["Camouflage", "SuppressiveFire"],
      activeAbilityNames: ["StrikeFromTheShadows"],
      passiveAbilityNames: ["HaywireMine"],
    },
    {
      id: "orksWarboss",
      name: "Gulgortz <Boss>",
      faction: "Orks",
      alliance: "Xenos",
      initialRarity: "Uncommon",
      health: 100,
      damage: 30,
      armour: 15,
      meleeDamage: "Power",
      meleeHits: 2,
      movement: 3,
      traits: [],
    },
  ],
  mows: [
    {
      id: "deathCrawler",
      name: "Plagueburst Crawler",
      faction: "DeathGuard",
      alliance: "Chaos",
      primaryAbility: { name: "Plaguespitter" },
    },
  ],
  equipment: [
    {
      id: "I_Block_C002",
      name: "Refractor Field",
      rarity: "Common",
      type: "I_Block",
      isRelic: false,
      allowedFactions: [],
    },
    {
      id: "I_Block_C005",
      name: "_I_Block_C005",
      rarity: "Common",
      type: "I_Block",
      isRelic: false,
    },
  ],
  npcs: [
    { name: "Cyrus", factionId: "AdeptusAstartes", traits: ["Camouflage"] },
    { name: "Cyrus", factionId: "AdeptusAstartes", traits: [] },
  ],
  "campaign-definitions": [
    {
      groupId: "eliteMirror2",
      releaseType: "standard",
      faction: "AstraMilitarum",
      types: ["EliteMirror"],
    },
    {
      groupId: "eventCampaign7",
      releaseType: "event",
      faction: "Orks",
      types: ["Standard", "Extremis"],
    },
    { groupId: "mysteryGroup", releaseType: "standard", types: ["Standard"] },
  ],
  "raid-bosses": {
    bosses: [
      {
        unitSetId: "GuildBoss1Boss1TyranTervigonLeviathan",
        kind: "boss",
        factionId: "Tyranids",
        traitIds: ["Synapse"],
      },
    ],
    primes: [],
  },
}

const names = {
  factions: { AdeptusAstartes: "Adeptus Astartes", DeathGuard: "Death Guard" },
  traits: { SuppressiveFire: "Suppressive Fire" },
  abilities: { StrikeFromTheShadows: "Strike from the Shadows" },
  damageTypes: { Bolter: "Bolter" },
  equipmentSlots: { I_Block: "Block" },
  raidBosses: { GuildBoss1Boss1TyranTervigonLeviathan: "Tervigon" },
  campaigns: {
    "fall-of-cadia": "Fall of Cadia",
    "orks-vs-blood-angels": "Blood Angels",
  },
}

const template = `<!doctype html>
<html lang="en">
  <head>
    <title>Tacticus Planner</title>
    <meta
      name="description"
      content="Generic"
    />
    <meta property="og:title" content="Tacticus Planner" />
    <meta property="og:image:width" content="1200" />
    <meta name="twitter:card" content="summary_large_image" />
    <script src="/theme-init.js"></script>
  </head>
  <body>
    <div id="root">
      <style>#boot{}</style>
      <div id="boot" role="status" aria-label="Loading…">
        <div class="logo">
          <img src="/logo.png" alt="" />
          <div class="bar"></div>
        </div>
      </div>
    </div>
    <script type="module" src="/assets/main.js"></script>
  </body>
</html>`

const routes = buildRoutes(catalog, names)
const byPath = (path) => routes.find((route) => route.path === path)

describe("buildRoutes", () => {
  it("lists the landing, legal and Library list pages, then one page per entity", () => {
    const paths = routes.map((route) => route.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        "/",
        "/privacy",
        "/terms",
        "/library/characters",
        "/library/upgrades",
        "/library/characters/astarCyrus",
        "/library/machines-of-war/deathCrawler",
        "/library/items/I_Block_C002",
        "/library/npcs/cyrus",
        "/library/campaigns/eliteMirror2",
        "/library/campaigns/eventCampaign7-extremis",
        "/library/raid-bosses/GuildBoss1Boss1TyranTervigonLeviathan",
      ])
    )
    expect(new Set(paths).size).toBe(paths.length)
  })

  it("gives every page its own title", () => {
    const titles = routes.map((route) => route.title)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it("names a character with locale names and the right article", () => {
    const cyrus = byPath("/library/characters/astarCyrus")
    expect(cyrus.title).toBe(
      "Cyrus (Adeptus Astartes): stats, abilities and rank-up materials | Tacticus Planner"
    )
    expect(cyrus.description).toContain(
      "Cyrus is an Epic Adeptus Astartes character"
    )
    expect(cyrus.description).toContain("Traits: Camouflage, Suppressive Fire.")
    expect(cyrus.facts).toContainEqual([
      "Active ability",
      "Strike from the Shadows",
    ])
    expect(byPath("/library/characters/orksWarboss").facts).toContainEqual([
      "Ranged",
      "None",
    ])
  })

  it("skips placeholder items, duplicate NPC names and campaigns the app doesn't list", () => {
    expect(byPath("/library/items/I_Block_C005")).toBeUndefined()
    expect(
      routes.filter((route) => route.path === "/library/npcs/cyrus")
    ).toHaveLength(1)
    expect(routes.some((route) => route.path.includes("mysteryGroup"))).toBe(
      false
    )
  })
})

describe("campaignLabel", () => {
  it("names storyline tiers and event difficulties", () => {
    expect(campaignLabel("eliteMirror2", "EliteMirror", names.campaigns)).toBe(
      "Fall of Cadia Mirror Elite"
    )
    expect(campaignLabel("eventCampaign7", "Extremis", names.campaigns)).toBe(
      "Blood Angels campaign event (Extremis)"
    )
    expect(
      campaignLabel("eventCampaign7", "Challenge", names.campaigns)
    ).toBeUndefined()
  })
})

describe("routeHtml", () => {
  const html = routeHtml(
    template,
    byPath("/library/characters/astarCyrus"),
    site
  )

  it("replaces the generic head tags with the route's own", () => {
    expect(html.match(/<title>/g)).toHaveLength(1)
    expect(html).toContain(
      "<title>Cyrus (Adeptus Astartes): stats, abilities and rank-up materials | Tacticus Planner</title>"
    )
    expect(html).not.toContain('content="Generic"')
    expect(html.match(/name="twitter:card"/g)).toHaveLength(1)
    expect(html.match(/property="og:image:width"/g)).toHaveLength(1)
    expect(html).toContain(
      '<link rel="canonical" href="https://new.tacticusplanner.app/library/characters/astarCyrus" />'
    )
    expect(html).toContain('<script src="/theme-init.js"></script>')
  })

  it("adds a breadcrumb as valid JSON-LD", () => {
    const json = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(
      html
    )?.[1]
    const data = JSON.parse(json ?? "")
    expect(data["@graph"][0]["@type"]).toBe("BreadcrumbList")
    expect(data["@graph"][0].itemListElement[2].name).toBe("Cyrus")
  })

  it("puts the summary inside #root after the boot screen", () => {
    const root = html.slice(
      html.indexOf('<div id="root">'),
      html.indexOf('<script type="module"')
    )
    expect(root.indexOf('<div id="boot"')).toBeLessThan(
      root.indexOf('<main id="seo-summary"')
    )
    expect(root).toMatch(/<h1[^>]*>Cyrus<\/h1>/)
    expect(root).toMatch(
      /<dt[^>]*>Faction<\/dt><dd[^>]*>Adeptus Astartes<\/dd>/
    )
    expect(root.trimEnd().endsWith("</div>")).toBe(true)
  })

  it("escapes catalog text", () => {
    const boss = routeHtml(
      template,
      byPath("/library/characters/orksWarboss"),
      site
    )
    expect(boss).toMatch(/<h1[^>]*>Gulgortz &lt;Boss&gt;<\/h1>/)
    expect(boss).not.toContain("<Boss>")
  })

  it("describes the app as a WebApplication on the landing page", () => {
    const home = routeHtml(template, byPath("/"), site)
    expect(home).toContain('"@type":"WebApplication"')
    expect(home).toContain(
      '<link rel="canonical" href="https://new.tacticusplanner.app/" />'
    )
  })

  it("gives the same page when run over its own output", () => {
    const route = byPath("/")
    const once = routeHtml(template, route, site)
    expect(routeHtml(once, route, site)).toBe(once)
  })

  it("refuses a template without #root", () => {
    expect(() =>
      routeHtml("<html><head></head><body></body></html>", byPath("/"), site)
    ).toThrow()
  })
})

describe("crawl files", () => {
  it("lists every route in the sitemap except individual NPCs", () => {
    const xml = sitemapXml(routes, site)
    const npcPages = routes.filter((route) =>
      route.path.startsWith("/library/npcs/")
    )
    expect(npcPages.length).toBeGreaterThan(0)
    expect(xml.match(/<url>/g)).toHaveLength(routes.length - npcPages.length)
    expect(xml).toContain(
      "<loc>https://new.tacticusplanner.app/library/characters/astarCyrus</loc>"
    )
    expect(xml).toContain(
      "<loc>https://new.tacticusplanner.app/library/npcs</loc>"
    )
    expect(xml).not.toContain("/library/npcs/cyrus")
  })

  it("opens production to crawlers and closes everything else", () => {
    const production = robotsTxt({ site, indexable: true })
    expect(production).toContain("User-agent: *\nAllow: /")
    expect(production).toContain("Disallow: /plan")
    expect(production).toContain("Disallow: /shared/")
    expect(production).toContain(
      "Sitemap: https://new.tacticusplanner.app/sitemap.xml"
    )
    expect(robotsTxt({ site, indexable: false })).toContain(
      "User-agent: *\nDisallow: /\n"
    )
  })

  it("indexes the site for agents in llms.txt and llms-full.txt", () => {
    const context = { site, gameVersion: "1.44" }
    const index = llmsTxt(routes, context)
    expect(index.startsWith("# Tacticus Planner\n\n> ")).toBe(true)
    expect(index).toContain(
      "- [Cyrus](https://new.tacticusplanner.app/library/characters/astarCyrus)"
    )
    const full = llmsFullTxt(routes, context)
    expect(full).toContain("## Plagueburst Crawler")
    expect(full).toContain("- Faction: Adeptus Astartes")
  })

  it("lists characters by name in both llms files", () => {
    const context = { site, gameVersion: "1.44" }
    const shuffled = [
      { path: "/library/characters/b", heading: "zealot", description: "" },
      { path: "/library/characters/a", heading: "Abaddon", description: "" },
      { path: "/library/characters/c", heading: "Calgar", description: "" },
    ]
    const index = llmsTxt(shuffled, context)
    expect(index.indexOf("[Abaddon]")).toBeLessThan(index.indexOf("[Calgar]"))
    expect(index.indexOf("[Calgar]")).toBeLessThan(index.indexOf("[zealot]"))
    const full = llmsFullTxt(shuffled, context)
    expect(full.indexOf("## Abaddon")).toBeLessThan(full.indexOf("## Calgar"))
    expect(full.indexOf("## Calgar")).toBeLessThan(full.indexOf("## zealot"))
  })

  it("writes each route to its folder's index.html", () => {
    expect(routeFile("/")).toBe("index.html")
    expect(routeFile("/library/characters/astarCyrus")).toBe(
      "library/characters/astarCyrus/index.html"
    )
  })
})
