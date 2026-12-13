import { useEffect } from "react"

/** Asks search engines not to index the page while it is mounted (a roster shared by link may be
 *  posted publicly). The API sends `X-Robots-Tag: noindex` for the data too. */
export function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta")
    meta.name = "robots"
    meta.content = "noindex"
    document.head.append(meta)
    return () => meta.remove()
  }, [])
}
