// Writes the files search engines and AI agents read into a built dist/ (spec: search-crawl-files):
// robots.txt, sitemap.xml, llms.txt, llms-full.txt and one HTML page per public route with its own
// title, description, canonical, Open Graph tags, JSON-LD and a text summary. Run after
// `vite build` (CI's deploy builds do, see .github/workflows/_build-web.yml):
//
//   node scripts/seo-files.mjs --mode production   # indexable, sitemap + llms.txt
//   node scripts/seo-files.mjs --mode staging      # Disallow: / and an X-Robots-Tag: noindex header
//
// The site and API URLs come from .env.<mode> (VITE_SITE_URL, VITE_API_BASE_URL); the environment
// overrides them. Routes come from the live game catalog, so the summaries match what the Library
// shows; English names come from public/locales/en.

import { existsSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

import {
  buildRoutes,
  llmsFullTxt,
  llmsTxt,
  robotsTxt,
  routeFile,
  routeHtml,
  sitemapXml,
} from "./seo/pages.mjs"

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const CATALOG_DATASETS = [
  "characters",
  "mows",
  "equipment",
  "npcs",
  "campaign-definitions",
  "raid-bosses",
]

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}

async function readEnvFile(mode) {
  const file = path.join(webRoot, `.env.${mode}`)
  if (!existsSync(file)) return {}
  const values = {}
  for (const line of (await readFile(file, "utf8")).split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line)
    if (match) values[match[1]] = match[2].replaceAll(/^["']|["']$/g, "")
  }
  return values
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"))
}

async function getJson(url, attempt = 1) {
  const response = await fetch(url, { headers: { Accept: "application/json" } })
  if (response.ok) return response.json()
  // The API scales to zero: give a cold start a few tries.
  if (attempt < 4 && response.status >= 500) {
    await new Promise((resolve) => setTimeout(resolve, attempt * 5000))
    return getJson(url, attempt + 1)
  }
  throw new Error(`GET ${url} failed with status ${response.status}`)
}

async function loadCatalog(apiBaseUrl) {
  const manifest = await getJson(`${apiBaseUrl}/api/v1/game-catalog/manifest`)
  const catalog = { gameVersion: manifest.gameVersion }
  await Promise.all(
    CATALOG_DATASETS.map(async (key) => {
      const entry = manifest.datasets.find((dataset) => dataset.key === key)
      if (!entry)
        throw new Error(`The catalog manifest has no "${key}" dataset.`)
      catalog[key] = (await getJson(new URL(entry.url, apiBaseUrl).href)).data
    })
  )
  return catalog
}

/** Leaf strings of a nested locale file, by their own key (`slots.I_Crit` → `I_Crit`). */
function flattenNames(value, out = {}) {
  for (const [key, child] of Object.entries(value)) {
    if (typeof child === "string") out[key] ??= child
    else if (child && typeof child === "object") flattenNames(child, out)
  }
  return out
}

async function loadNames() {
  const locale = (name) =>
    readJson(path.join(webRoot, "public/locales/en", `${name}.json`))
  return {
    factions: await locale("factions"),
    traits: await locale("traits"),
    abilities: await locale("abilities"),
    damageTypes: await locale("damageTypes"),
    equipmentSlots: flattenNames(await locale("equipment")),
    raidBosses: await locale("raidBosses"),
    campaigns: (await locale("campaigns")).names,
  }
}

const mode = option("mode", "production")
const dist = path.resolve(option("dist", path.join(webRoot, "dist")))
const env = { ...(await readEnvFile(mode)), ...process.env }
const site = env.VITE_SITE_URL?.replace(/\/$/, "")
const apiBaseUrl = env.VITE_API_BASE_URL?.replace(/\/$/, "")
if (!site || !apiBaseUrl) {
  throw new Error(
    `VITE_SITE_URL and VITE_API_BASE_URL must be set (.env.${mode}).`
  )
}
const indexable = mode === "production"

const template = await readFile(path.join(dist, "index.html"), "utf8")
const catalog = await loadCatalog(apiBaseUrl)
const routes = buildRoutes(catalog, await loadNames())
const write = async (file, content) => {
  const target = path.join(dist, file)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, content)
}

await write("robots.txt", robotsTxt({ site, indexable }))
if (indexable) {
  const context = { site, gameVersion: catalog.gameVersion }
  await write("sitemap.xml", sitemapXml(routes, site))
  await write("llms.txt", llmsTxt(routes, context))
  await write("llms-full.txt", llmsFullTxt(routes, context))
} else {
  // Route headers don't apply to responses served through the navigation fallback, so the
  // noindex header has to be global.
  const configFile = path.join(dist, "staticwebapp.config.json")
  const config = await readJson(configFile)
  config.globalHeaders = {
    ...config.globalHeaders,
    "X-Robots-Tag": "noindex, nofollow",
  }
  await writeFile(configFile, `${JSON.stringify(config, null, 2)}\n`)
}
for (const route of routes) {
  await write(routeFile(route.path), routeHtml(template, route, site))
}

console.log(
  `seo-files: ${mode}, ${routes.length} routes, game ${catalog.gameVersion}, site ${site}`
)
