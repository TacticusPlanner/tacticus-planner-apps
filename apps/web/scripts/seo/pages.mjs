// Pure builders for the files search engines and AI agents read (spec: search-crawl-files):
// robots.txt, sitemap.xml, llms.txt, llms-full.txt and one static HTML page per public route.
// scripts/seo-files.mjs loads the catalog and locale names and writes the results into dist/.

const APP_NAME = "Tacticus Planner"
const GAME_NAME = "Warhammer 40,000: Tacticus"
const DISCORD_URL = "https://discord.gg/8mcWKVAYZf" // = shared/config/external-links.ts
const GITHUB_URL = "https://github.com/TacticusPlanner" // = shared/config/external-links.ts

/** Sign-in-only sections: a signed-out visitor (or crawler) is sent to the landing page. */
const SIGN_IN_ONLY_PATHS = [
  "/home",
  "/plan",
  "/dailies",
  "/legendary-events",
  "/guild",
  "/account",
  "/connect",
  "/setup",
  "/my-game/",
  "/redirect.html",
  // Players' shared roster links: public, but personal and not worth indexing.
  "/shared/",
]

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

/** `SuppressiveFire` → `Suppressive Fire`; the fallback when a locale has no name for an id. */
function humanize(id) {
  return String(id)
    .replaceAll(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll(/[_-]+/g, " ")
    .trim()
}

const withArticle = (word) =>
  /^[AEIOU]/i.test(String(word)) ? `an ${word}` : `a ${word}`

/** Same rule as entities/npc/lib/npc-slug.ts. */
function npcSlug(name) {
  return name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
}

// Same rules as pages/library/model/campaigns/campaign-library.ts (campaignSlug) and
// packages/game-catalog/src/game-entities/icons/campaign.ts (campaignDescriptor).
const STORYLINE_NAME_KEYS = {
  1: "indomitus",
  2: "fall-of-cadia",
  3: "octarius",
  4: "saim-hann",
}
const EVENT_NAME_KEYS = {
  1: "death-guard-vs-admech",
  2: "ultramarines-vs-tyranids",
  3: "genestealers-vs-tau-empire",
  4: "adepta-sororitas-vs-death-guard",
  5: "world-eaters-vs-adepta-sororitas",
  6: "necrons-vs-dark-angels",
  7: "orks-vs-blood-angels",
}
const STORYLINE_TIERS = {
  campaign: "",
  mirror: " Mirror",
  elite: " Elite",
  eliteMirror: " Mirror Elite",
}

function campaignSlug(definition, type) {
  return definition.releaseType === "event"
    ? `${definition.groupId}-${type.toLowerCase()}`
    : definition.groupId
}

/** The campaign's English name, or undefined for a group the app doesn't list either. */
export function campaignLabel(groupId, type, campaignNames) {
  const storyline = /^(campaign|mirror|elite|eliteMirror)([1-4])$/.exec(groupId)
  if (storyline) {
    const key = STORYLINE_NAME_KEYS[storyline[2]]
    return `${campaignNames[key] ?? humanize(key)}${STORYLINE_TIERS[storyline[1]]}`
  }
  const event = /^eventCampaign([1-7])$/.exec(groupId)
  if (event && (type === "Standard" || type === "Extremis")) {
    const key = EVENT_NAME_KEYS[event[1]]
    return `${campaignNames[key] ?? humanize(key)} campaign event (${type})`
  }
  return undefined
}

const listRoutes = [
  {
    path: "/library/characters",
    heading: "Characters",
    title: `Tacticus characters: stats, traits and rank-up materials | ${APP_NAME}`,
    description: `Every ${GAME_NAME} character with stats, traits, abilities, equipment slots and the upgrade materials needed for each rank.`,
    priority: "0.9",
  },
  {
    path: "/library/machines-of-war",
    heading: "Machines of War",
    title: `Tacticus Machines of War: abilities and upgrade costs | ${APP_NAME}`,
    description: `Every Machine of War in ${GAME_NAME} with its primary and secondary abilities and upgrade materials.`,
    priority: "0.8",
  },
  {
    path: "/library/items",
    heading: "Items",
    title: `Tacticus equipment items and relics | ${APP_NAME}`,
    description: `Every equipment item and relic in ${GAME_NAME}: slot, rarity, stats by level and which characters can equip it.`,
    priority: "0.8",
  },
  {
    path: "/library/upgrades",
    heading: "Upgrades",
    title: `Tacticus upgrade materials: recipes and where to farm them | ${APP_NAME}`,
    description: `Every upgrade material in ${GAME_NAME}: its crafting recipe, the campaign nodes that drop it and the characters that use it.`,
    priority: "0.8",
  },
  {
    path: "/library/npcs",
    heading: "NPCs",
    title: `Tacticus enemies (NPCs): stats, traits and abilities | ${APP_NAME}`,
    description: `Enemy units in ${GAME_NAME} campaigns and events with stats, traits and abilities.`,
    priority: "0.7",
  },
  {
    path: "/library/campaigns",
    heading: "Campaigns",
    title: `Tacticus campaigns and campaign events: battles and enemies | ${APP_NAME}`,
    description: `Every ${GAME_NAME} campaign and campaign event, with each battle's enemies and rewards.`,
    priority: "0.8",
  },
  {
    path: "/library/raid-bosses",
    heading: "Guild Raid bosses",
    title: `Tacticus Guild Raid bosses: stats, abilities and modifiers | ${APP_NAME}`,
    description: `Guild Raid bosses and primes in ${GAME_NAME} for every rarity tier, with stats, abilities and season modifiers.`,
    priority: "0.8",
  },
  {
    path: "/library/shops",
    heading: "Daily shops",
    title: `Tacticus daily shops: what each shop sells | ${APP_NAME}`,
    description: `What each daily shop in ${GAME_NAME} offers, any day of the week.`,
    priority: "0.7",
  },
  {
    path: "/library/offers",
    heading: "Offers",
    title: `Tacticus offers: what each paid pack is worth in Blackstone | ${APP_NAME}`,
    description: `Every paid offer in ${GAME_NAME} valued in Blackstone and dollars, so you can see which packs are worth their price.`,
    priority: "0.7",
  },
]

/**
 * Every public, indexable route with its title, description and summary facts.
 *
 * @param catalog `{ characters, mows, equipment, npcs, "campaign-definitions", "raid-bosses" }`
 *   as the catalog API serves them (`data` of each dataset).
 * @param names English names by id: `{ factions, traits, abilities, damageTypes, equipmentSlots,
 *   raidBosses, campaigns }` (from public/locales/en).
 */
export function buildRoutes(catalog, names) {
  const name = (table, id) => names[table]?.[id] ?? humanize(id)
  const faction = (id) => name("factions", id)
  const list = (table, ids) =>
    (ids ?? []).map((id) => name(table, id)).join(", ")

  const routes = [
    {
      path: "/",
      title: `Roster goals and daily plans for ${GAME_NAME} | ${APP_NAME}`,
      description:
        "Free fan-made planner for Tacticus: set goals for your roster and get a daily plan for raids, events and upgrades, synced from your game account.",
      heading: APP_NAME,
      priority: "1.0",
      home: true,
    },
    ...listRoutes,
    {
      path: "/privacy",
      title: `Privacy & cookies | ${APP_NAME}`,
      description: `How ${APP_NAME} handles sign-in, your Tacticus API key and planner data.`,
      heading: "Privacy & cookies",
      priority: "0.2",
    },
    {
      path: "/terms",
      title: `Terms of use | ${APP_NAME}`,
      description: `Terms of use for ${APP_NAME}, a free fan-made planner for ${GAME_NAME}.`,
      heading: "Terms of use",
      priority: "0.2",
    },
  ]

  for (const unit of catalog.characters ?? []) {
    const unitFaction = faction(unit.faction)
    const traits = list("traits", unit.traits)
    routes.push({
      path: `/library/characters/${encodeURIComponent(unit.id)}`,
      heading: unit.name,
      breadcrumb: ["Characters", "/library/characters"],
      priority: "0.6",
      title: `${unit.name} (${unitFaction}): stats, abilities and rank-up materials | ${APP_NAME}`,
      description: `${unit.name} is ${withArticle(unit.initialRarity)} ${unitFaction} character in ${GAME_NAME}. Base stats: ${unit.health} health, ${unit.damage} damage, ${unit.armour} armour. Traits: ${traits || "none"}.`,
      facts: [
        ["Faction", unitFaction],
        ["Alliance", unit.alliance],
        ["Starting rarity", unit.initialRarity],
        [
          "Health / damage / armour",
          `${unit.health} / ${unit.damage} / ${unit.armour}`,
        ],
        [
          "Melee",
          `${name("damageTypes", unit.meleeDamage)} × ${unit.meleeHits}`,
        ],
        [
          "Ranged",
          unit.rangedDamage
            ? `${name("damageTypes", unit.rangedDamage)} × ${unit.rangedHits}, range ${unit.rangeDistance}`
            : "None",
        ],
        ["Movement", unit.movement],
        ["Traits", traits || "None"],
        ["Active ability", list("abilities", unit.activeAbilityNames)],
        ["Passive ability", list("abilities", unit.passiveAbilityNames)],
      ],
    })
  }

  for (const mow of catalog.mows ?? []) {
    const mowFaction = faction(mow.faction)
    routes.push({
      path: `/library/machines-of-war/${encodeURIComponent(mow.id)}`,
      heading: mow.name,
      breadcrumb: ["Machines of War", "/library/machines-of-war"],
      priority: "0.6",
      title: `${mow.name} (${mowFaction} Machine of War): abilities and upgrades | ${APP_NAME}`,
      description: `${mow.name} is ${withArticle(mowFaction)} Machine of War in ${GAME_NAME}. See its primary and secondary abilities and the materials to upgrade them.`,
      facts: [
        ["Faction", mowFaction],
        ["Alliance", mow.alliance],
        [
          "Primary ability",
          mow.primaryAbility ? name("abilities", mow.primaryAbility.name) : "",
        ],
        [
          "Secondary ability",
          mow.secondaryAbility
            ? name("abilities", mow.secondaryAbility.name)
            : "",
        ],
      ],
    })
  }

  for (const item of catalog.equipment ?? []) {
    if (!item.name || item.name.startsWith("_")) continue
    const slot = name("equipmentSlots", item.type)
    routes.push({
      path: `/library/items/${encodeURIComponent(item.id)}`,
      heading: item.name,
      breadcrumb: ["Items", "/library/items"],
      priority: "0.4",
      title: `${item.name} (${item.rarity} ${slot}) | ${APP_NAME}`,
      description: `${item.name} is ${withArticle(item.rarity)}${item.isRelic ? " relic" : ""} ${slot} item in ${GAME_NAME}. See its stats by level and which characters can equip it.`,
      facts: [
        ["Rarity", item.rarity],
        ["Slot", slot],
        ["Relic", item.isRelic ? "Yes" : "No"],
        ["Factions", list("factions", item.allowedFactions) || "Any"],
      ],
    })
  }

  const npcSlugs = new Set()
  for (const npc of catalog.npcs ?? []) {
    const slug = npcSlug(npc.name ?? "")
    if (!slug || npcSlugs.has(slug)) continue
    npcSlugs.add(slug)
    const npcFaction = faction(npc.factionId)
    routes.push({
      path: `/library/npcs/${slug}`,
      heading: npc.name,
      breadcrumb: ["NPCs", "/library/npcs"],
      priority: "0.4",
      // Many NPCs are enemy versions of playable characters and few are searched for: they keep
      // their own page and head, but stay out of the sitemap so thin pages don't weigh on the site.
      inSitemap: false,
      title: `${npc.name} (${npcFaction} enemy): stats and traits | ${APP_NAME}`,
      description: `${npc.name} is ${withArticle(npcFaction)} enemy in ${GAME_NAME}. See its stats, traits and abilities.`,
      facts: [
        ["Faction", npcFaction],
        ["Traits", list("traits", npc.traits) || "None"],
      ],
    })
  }

  const campaignSlugs = new Set()
  for (const definition of catalog["campaign-definitions"] ?? []) {
    for (const type of definition.types ?? []) {
      const slug = campaignSlug(definition, type)
      const label = campaignLabel(
        definition.groupId,
        type,
        names.campaigns ?? {}
      )
      if (!label || campaignSlugs.has(slug)) continue
      campaignSlugs.add(slug)
      routes.push({
        path: `/library/campaigns/${encodeURIComponent(slug)}`,
        heading: label,
        breadcrumb: ["Campaigns", "/library/campaigns"],
        priority: "0.5",
        title: `${label}: battles, enemies and rewards | ${APP_NAME}`,
        description: `Every battle in ${label} in ${GAME_NAME}, with each battle's enemies and rewards.`,
        facts: [["Faction", faction(definition.faction)]],
      })
    }
  }

  const raid = catalog["raid-bosses"] ?? {}
  for (const unit of [...(raid.bosses ?? []), ...(raid.primes ?? [])]) {
    const unitName = name("raidBosses", unit.unitSetId)
    const unitFaction = faction(unit.factionId)
    routes.push({
      path: `/library/raid-bosses/${encodeURIComponent(unit.unitSetId)}`,
      heading: unitName,
      breadcrumb: ["Guild Raid Bosses", "/library/raid-bosses"],
      priority: "0.5",
      title: `${unitName} (Guild Raid ${unit.kind}): stats and abilities | ${APP_NAME}`,
      description: `${unitName} is ${withArticle(unitFaction)} Guild Raid ${unit.kind} in ${GAME_NAME}. See its stats by rarity tier, abilities and traits.`,
      facts: [
        ["Faction", unitFaction],
        ["Role", unit.kind],
        ["Traits", list("traits", unit.traitIds)],
      ],
    })
  }

  return routes
}

function jsonLd(route, site) {
  const graph = []
  if (route.home) {
    graph.push(
      {
        "@type": "WebApplication",
        "@id": `${site}/#app`,
        name: APP_NAME,
        url: `${site}/`,
        applicationCategory: "GameApplication",
        applicationSubCategory: "Game companion planner",
        operatingSystem: "Any (web browser); installable PWA",
        browserRequirements: "Requires JavaScript",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: route.description,
        inLanguage: ["en", "de", "fr", "es"],
        about: {
          "@type": "VideoGame",
          name: GAME_NAME,
          gamePlatform: ["iOS", "Android", "PC"],
          publisher: { "@type": "Organization", name: "Snowprint Studios" },
        },
        featureList: [
          "Roster goals with timelines (ascend, promote, rank up)",
          "Daily raid plan for campaign nodes",
          "Legendary Event team and track planner",
          "Guild Raid boss reference and guild insights",
          "Guild War offense planning",
          "Sync from the Tacticus API key",
          "Import from Tacticus Planner V1",
        ],
        sameAs: [GITHUB_URL, DISCORD_URL],
      },
      {
        "@type": "WebSite",
        "@id": `${site}/#website`,
        name: APP_NAME,
        url: `${site}/`,
      }
    )
  }
  if (route.breadcrumb) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Library",
          item: `${site}/library/characters`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: route.breadcrumb[0],
          item: `${site}${route.breadcrumb[1]}`,
        },
        { "@type": "ListItem", position: 3, name: route.heading },
      ],
    })
  }
  if (graph.length === 0) return ""
  const json = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replaceAll("<", "\\u003c")
  return `<script type="application/ld+json">${json}</script>`
}

/**
 * index.html with the route's own head tags, and a text summary inside #root after the boot
 * screen. createRoot() replaces #root's children when the app mounts, so the summary is what
 * crawlers without JavaScript read; the `<noscript>` style hides the boot overlay for them.
 */
export function routeHtml(template, route, site) {
  const url = `${site}${route.path}`
  const head = [
    `<title>${escapeHtml(route.title)}</title>`,
    `<meta name="description" content="${escapeHtml(route.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${APP_NAME}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:title" content="${escapeHtml(route.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(route.description)}" />`,
    `<meta property="og:image" content="${site}/og-image.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`,
    `<meta name="twitter:image" content="${site}/og-image.png" />`,
    jsonLd(route, site),
  ].filter(Boolean)

  const withoutGenericTags = template
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replaceAll(
      /\s*<meta\s+(?:name|property)="(?:description|og:[\w:]+|twitter:[\w:]+)"[^>]*?\/?>/g,
      ""
    )
    .replaceAll(/\s*<link rel="canonical"[^>]*>/g, "")
    // A second run over an already written index.html starts from the same template.
    .replaceAll(
      /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
      ""
    )
    .replaceAll(
      /\s*<noscript><style>#boot\{display:none\}<\/style><\/noscript><main id="seo-summary"[\s\S]*?<\/main>/g,
      ""
    )
  if (!withoutGenericTags.includes('<div id="root">')) {
    throw new Error('index.html has no <div id="root">')
  }

  const facts = (route.facts ?? []).filter(
    ([, value]) => value !== undefined && value !== ""
  )
  const factList =
    facts.length > 0
      ? `<dl style="margin:0 0 1rem">${facts.map(([label, value]) => `<dt style="font-weight:600">${escapeHtml(label)}</dt><dd style="margin:0 0 .5rem">${escapeHtml(value)}</dd>`).join("")}</dl>`
      : ""
  const summary = [
    `<noscript><style>#boot{display:none}</style></noscript>`,
    `<main id="seo-summary" style="min-height:100svh;padding:1.5rem max(1.5rem,calc(50% - 24rem));font:1rem/1.5 system-ui,sans-serif;color:#e4e4e7;background:#0b1222">`,
    `<h1 style="font-size:1.75rem;font-weight:700;margin:0 0 .75rem">${escapeHtml(route.heading)}</h1>`,
    `<p style="margin:0 0 1rem">${escapeHtml(route.description)}</p>`,
    factList,
    `<p><a href="/" style="color:inherit">${APP_NAME}</a> · <a href="/library/characters" style="color:inherit">Library</a> · Free and fan-made; not affiliated with Snowprint Studios or Games Workshop.</p>`,
    `</main>`,
  ].join("")

  return withoutGenericTags
    .replace("</head>", `  ${head.join("\n    ")}\n  </head>`)
    .replace(
      /(<div id="root">[\s\S]*?<div id="boot"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>)/,
      `$1\n      ${summary}`
    )
}

export function sitemapXml(routes, site) {
  const urls = routes
    .filter((route) => route.inSitemap !== false)
    .map(
      (route) =>
        `  <url><loc>${escapeHtml(`${site}${route.path}`)}</loc><priority>${route.priority}</priority></url>`
    )
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`
}

/** Production lets every crawler (search, AI answer and AI training bots) read the public pages. */
export function robotsTxt({ site, indexable }) {
  if (!indexable) {
    return "# Not the production site: keep it out of every index.\nUser-agent: *\nDisallow: /\n"
  }
  return [
    `# ${APP_NAME}`,
    "User-agent: *",
    "Allow: /",
    "# Sign-in-only pages: they send signed-out visitors to the landing page.",
    ...SIGN_IN_ONLY_PATHS.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${site}/sitemap.xml`,
    "",
  ].join("\n")
}

/** A section's entity pages by name (then path, for two units with one name), for the llms files. */
const entityRoutes = (routes, prefix) =>
  routes
    .filter((route) => route.path.startsWith(prefix))
    .toSorted(
      (a, b) =>
        a.heading.localeCompare(b.heading, "en", { sensitivity: "base" }) ||
        a.path.localeCompare(b.path)
    )

/** The llmstxt.org index: what the site is, its key pages, and where the full data is. */
export function llmsTxt(routes, { site, gameVersion }) {
  const links = (prefix) =>
    entityRoutes(routes, prefix)
      .map((route) => `- [${route.heading}](${site}${route.path})`)
      .join("\n")
  const keyPaths = new Set(["/", ...listRoutes.map((route) => route.path)])
  const keyPages = routes
    .filter((route) => keyPaths.has(route.path))
    .map(
      (route) =>
        `- [${route.heading}](${site}${route.path}): ${route.description}`
    )
    .join("\n")

  return `# ${APP_NAME}

> ${APP_NAME} is a free, fan-made web app for the game ${GAME_NAME}. Players set goals for their roster (ascend, promote and rank up characters and Machines of War) and get a daily plan for campaign raids, Legendary Events, Guild Raids and Guild War, synced from their in-game Tacticus API key. A public Library documents the game's data. Not affiliated with Snowprint Studios or Games Workshop.

Game data version: ${gameVersion}. The planner needs a free account (Google or email sign-in); the Library does not.

## Key pages

${keyPages}

## Characters

${links("/library/characters/")}

## Machines of War

${links("/library/machines-of-war/")}

## Full data

- [llms-full.txt](${site}/llms-full.txt): every character and Machine of War as plain text
- [sitemap.xml](${site}/sitemap.xml): every public page except individual NPCs

## Optional

- [Privacy](${site}/privacy)
- [Terms](${site}/terms)
- [Source code](${GITHUB_URL})
- [Discord](${DISCORD_URL})
`
}

/** Every character and Machine of War as plain text, for agents that read one file. */
export function llmsFullTxt(routes, { site, gameVersion }) {
  const blocks = [
    ...entityRoutes(routes, "/library/characters/"),
    ...entityRoutes(routes, "/library/machines-of-war/"),
  ].map((route) =>
    [
      `## ${route.heading}`,
      `URL: ${site}${route.path}`,
      route.description,
      ...(route.facts ?? [])
        .filter(([, value]) => value !== "")
        .map(([label, value]) => `- ${label}: ${value}`),
    ].join("\n")
  )
  return `# ${APP_NAME}: Library data (${GAME_NAME}, game version ${gameVersion})\n\n${blocks.join("\n\n")}\n`
}

/** dist-relative file a route's HTML is written to (`/` keeps index.html). */
export function routeFile(path) {
  if (path === "/") return "index.html"
  return [
    ...path.split("/").filter(Boolean).map(decodeURIComponent),
    "index.html",
  ].join("/")
}
