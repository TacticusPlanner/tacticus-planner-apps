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

type ShareAction = "share" | "copy" | "download"

/**
 * The share image's actions over the preview element `setCard` points at: Share (the share sheet,
 * where the browser takes image files), Copy image (where the clipboard takes images) and Download.
 * The PNG renders on the first press and is kept until `content` (what the preview shows) changes:
 * a capture holds the page for a moment, so it never runs while the player looks at the preview or
 * flips its switches (feedback Dec 10). `pending` names the action waiting for it. A share sheet
 * only opens during the press, so a Share that waited too long asks for a second tap, which finds
 * the image ready. A failure shows a toast.
 */
export function useShareImageExport(fileName: string, content: unknown) {
  const { t } = useTranslation("legendaryEvents")
  const element = useRef<HTMLElement | null>(null)
  const image = useRef<Promise<Blob> | null>(null)
  const [pending, setPending] = useState<ShareAction | null>(null)

  const render = useCallback((): Promise<Blob> => {
    if (image.current) return image.current
    const target = element.current
    if (!target) return Promise.reject(new Error("No share image to render"))
    // After the next paint, so the pressed button's spinner shows before the capture holds the page.
    const pending = new Promise<void>((resolve) => {
      afterNextPaint(resolve)
    }).then(() => captureElementPng(target))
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

  // The rendered image follows the preview: a change drops it, and the next press renders again.
  useEffect(() => {
    image.current = null
  }, [content])

  const run = (name: ShareAction, action: () => Promise<void>) => {
    if (pending) return
    setPending(name)
    action()
      .catch(() => toast.error(t("share.failed")))
      .finally(() => setPending(null))
  }

  return {
    setCard,
    busy: pending !== null,
    pending,
    canShare: canShareImageFiles(),
    canCopy: canCopyImage(),
    share: () =>
      run("share", async () => {
        const result = await shareImageFile(await render(), fileName)
        if (result === "needsTap") toast(t("share.tapAgain"))
      }),
    // The clipboard write starts during the press, with the image still rendering if need be.
    copy: () => {
      const blob = render()
      run("copy", async () => {
        await copyImage(blob)
        toast.success(t("share.copied"))
      })
    },
    download: () =>
      run("download", async () => {
        downloadBlob(await render(), fileName)
      }),
  }
}
