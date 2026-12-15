/*
 * Scrolls long public pages on a phone in small steps, down and back up, and fails if the app
 * crashes to its error page on the way.
 *
 * Scroll-driven UI (the phone header that shrinks, the back-to-top button) can change the page's
 * size when it changes, and so flip itself back: a render loop React stops with error #185 and the
 * app's error page. v2.11.0 shipped one at 20% down every long page (the back-to-top button); a
 * finger scroll goes through every pixel and hit it every time, a mouse wheel or a quick test
 * skipped over it. Steps here stay under the narrowest such band, 12px.
 *
 * Runs against the production build with no sign-in (playwright.smoke.config.ts):
 *   pnpm --filter web build:production
 *   pnpm --filter web e2e:smoke
 */
import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"

/** Under the 12px the back-to-top button's 60px of room moves the 20% mark. */
const STEP_PX = 8

/** Long public pages under the phone shell. Library > Upgrades is about 24 screens on a phone. */
const PAGES = ["/library/upgrades", "/library/characters"]

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
})

/**
 * The build calls the API it was built for, which only allows its own site's origin. Pass the
 * calls through Playwright (no CORS there) and allow this origin on the way back, so the pages get
 * the real public game catalog without a sign-in or a copy of it in the repo.
 */
async function proxyApi(page: Page) {
  await page.route(/\/api\/v1\//, async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders(route) })
      return
    }
    const response = await route.fetch()
    await route.fulfill({
      response,
      headers: { ...response.headers(), ...corsHeaders(route) },
    })
  })
}

function corsHeaders(route: {
  request(): { headers(): Record<string, string> }
}) {
  return {
    "access-control-allow-origin": route.request().headers()["origin"] ?? "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
  }
}

/** Scrolls from `from` to `to` one step per frame, so scroll listeners and React see each step.
 *  Returns the position the error page appeared at, or null. */
function sweep(page: Page, from: number, to: number) {
  return page.evaluate(
    async ({ from, to, step }) => {
      const direction = Math.sign(to - from)
      for (let y = from; direction * (to - y) >= 0; y += direction * step) {
        window.scrollTo(0, y)
        await new Promise((resolve) => requestAnimationFrame(resolve))
        if (document.querySelector("[data-testid=app-error-page]")) return y
      }
      return null
    },
    { from, to, step: STEP_PX }
  )
}

for (const path of PAGES) {
  test(`${path} survives a slow scroll on a phone`, async ({ page }) => {
    test.setTimeout(240_000)
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await proxyApi(page)

    await page.goto(path)
    await page.locator("[data-slot=mobile-header]").waitFor()
    // Wait for the list to fill in: the page is only long once the catalog has loaded.
    await expect
      .poll(
        () =>
          page.evaluate(
            () => document.documentElement.scrollHeight - window.innerHeight
          ),
        { timeout: 30_000 }
      )
      .toBeGreaterThan(844 * 3)

    const scrollable = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    )
    const crashedDown = await sweep(page, 0, scrollable)
    const crashedUp =
      crashedDown === null ? await sweep(page, scrollable, 0) : null

    expect(
      { crashedDown, crashedUp, errors },
      `${path} crashed while scrolling (page ${scrollable}px)`
    ).toEqual({ crashedDown: null, crashedUp: null, errors: [] })
  })
}
