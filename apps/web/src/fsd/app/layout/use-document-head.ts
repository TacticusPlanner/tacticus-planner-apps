import { useEffect } from "react"
import { useLocation } from "react-router"

import {
  applyDocumentHead,
  canonicalUrl,
  usePageHeadOverride,
} from "@/shared/lib"

import { documentTitle } from "./document-title"

const siteUrl = import.meta.env.VITE_SITE_URL

/**
 * Keeps the browser title, canonical link and robots meta in step with the page on screen: the
 * page's own head (`usePageHead`, e.g. an entity's name) wins over the layout's section title.
 */
export function useDocumentHead(
  sectionTitle: string | undefined,
  appName: string
) {
  const { pathname } = useLocation()
  const override = usePageHeadOverride()
  const title = documentTitle(override?.title ?? sectionTitle, appName)
  const canonical = canonicalUrl(siteUrl, pathname)
  const isNoindex = Boolean(override?.noindex)

  useEffect(() => {
    applyDocumentHead(document, { title, canonical, noindex: isNoindex })
  }, [title, canonical, isNoindex])
}
