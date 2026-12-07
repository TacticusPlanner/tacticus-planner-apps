import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"

import {
  afterNextPaint,
  canCopyImage,
  canShareImageFiles,
  captureElementPng,
  copyImage,
  downloadBlob,
  shareImageFile,
} from "@/shared/lib"

/**
 * The share image's actions over the preview element `setCard` points at: Share (the share sheet,
 * where the browser takes image files), Copy image (where the clipboard takes images) and Download.
 * The PNG renders once the preview has painted, and again whenever `content` (what the preview
 * shows) changes, so Share finds it ready: a share sheet only opens during the press. A failure
 * shows a toast.
 */
export function useShareImageExport(fileName: string, content: unknown) {
  const { t } = useTranslation("legendaryEvents")
  const element = useRef<HTMLElement | null>(null)
  const image = useRef<Promise<Blob> | null>(null)
  const [busy, setBusy] = useState(false)

  const render = useCallback((): Promise<Blob> => {
    if (image.current) return image.current
    const target = element.current
    if (!target) return Promise.reject(new Error("No share image to render"))
    const pending = captureElementPng(target)
    image.current = pending
    // A failed render is not kept: the next press tries again.
    pending.catch(() => {
      if (image.current === pending) image.current = null
    })
    return pending
  }, [])

  const setCard = useCallback((node: HTMLElement | null) => {
    element.current = node
  }, [])

  // The rendered image follows the preview: drop it and render again once the change has painted.
  useEffect(() => {
    image.current = null
    afterNextPaint(() => {
      if (element.current) render().catch(() => {})
    })
  }, [content, render])

  const run = (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    action()
      .catch(() => toast.error(t("share.failed")))
      .finally(() => setBusy(false))
  }

  return {
    setCard,
    busy,
    canShare: canShareImageFiles(),
    canCopy: canCopyImage(),
    share: () =>
      run(async () => {
        const result = await shareImageFile(await render(), fileName)
        if (result === "needsTap") toast(t("share.tapAgain"))
      }),
    // The clipboard write starts during the press, with the image still rendering if need be.
    copy: () => {
      const blob = render()
      run(async () => {
        await copyImage(blob)
        toast.success(t("share.copied"))
      })
    },
    download: () =>
      run(async () => {
        downloadBlob(await render(), fileName)
      }),
  }
}
