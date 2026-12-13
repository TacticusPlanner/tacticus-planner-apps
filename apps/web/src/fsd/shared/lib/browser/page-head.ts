import { useEffect, useSyncExternalStore } from "react"

/**
 * What the page on screen says about itself beyond the shell's section title: its own browser
 * title (an entity's name instead of "Characters") and whether search engines may index it.
 */
export type PageHead = {
  /** Browser-title prefix, before " | {app name}". */
  title?: string
  /** Asks search engines not to index the page (a missing entity). */
  noindex?: boolean
}

let current: PageHead | undefined
const listeners = new Set<() => void>()

function setPageHead(head: PageHead | undefined) {
  current = head
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => current

/** The head the page on screen declared with `usePageHead`, if any. */
export function usePageHeadOverride(): PageHead | undefined {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * Declares the page's own head while it is mounted. Pass `undefined` while the page has nothing to
 * say yet (data still loading); the shell then keeps its section title.
 */
export function usePageHead(head: PageHead | undefined) {
  const title = head?.title
  const noindex = head?.noindex
  useEffect(() => {
    if (title === undefined && !noindex) return
    setPageHead({ title, noindex })
    return () => setPageHead(undefined)
  }, [title, noindex])
}

/** The canonical address of a path: the site's origin, the path, no query string or hash. */
export function canonicalUrl(siteUrl: string | undefined, pathname: string) {
  if (!siteUrl) return undefined
  return `${siteUrl.replace(/\/+$/, "")}${pathname}`
}

const ROBOTS_INDEX = "index, follow, max-image-preview:large"
const ROBOTS_NOINDEX = "noindex, follow"

function upsertMeta(document_: Document, name: string, content: string) {
  let meta = document_.head.querySelector<HTMLMetaElement>(
    `meta[name="${name}"]`
  )
  if (!meta) {
    meta = document_.createElement("meta")
    meta.name = name
    document_.head.append(meta)
  }
  meta.content = content
}

function upsertCanonical(document_: Document, href: string) {
  let link = document_.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  )
  if (!link) {
    link = document_.createElement("link")
    link.rel = "canonical"
    document_.head.append(link)
  }
  link.href = href
}

/**
 * Writes the browser title, the canonical link and the robots meta. The per-route HTML written at
 * build time (scripts/seo-files.mjs) already carries them for a first load; this keeps them right
 * after client-side navigation and on pages the build doesn't know (filters, missing entities).
 */
export function applyDocumentHead(
  document_: Document,
  head: { title: string; canonical?: string; noindex?: boolean }
) {
  document_.title = head.title
  if (head.canonical) upsertCanonical(document_, head.canonical)
  upsertMeta(document_, "robots", head.noindex ? ROBOTS_NOINDEX : ROBOTS_INDEX)
}
