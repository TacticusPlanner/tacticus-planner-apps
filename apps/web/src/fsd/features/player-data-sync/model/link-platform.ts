import { isMacPlatform, isWindowsPlatform } from "@/shared/lib"

/** Where the Link dialog appears: Windows gets Link and upload, a Mac gets upload only. */
export type LinkPlatform = "windows" | "mac"

/**
 * The desktop the browser runs on, or null on phones, tablets and Linux. iPhones and iPads also
 * report "Mac" (iPadOS even as `MacIntel`), so a touch screen rules a Mac out.
 */
export function linkPlatform(): LinkPlatform | null {
  if (isWindowsPlatform()) return "windows"
  if (!isMacPlatform()) return null
  const appleMobile =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    navigator.maxTouchPoints > 1
  return appleMobile ? null : "mac"
}
