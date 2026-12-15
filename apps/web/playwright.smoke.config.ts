import { defineConfig, devices } from "@playwright/test"

// Signed-out smoke tests against the production build (`vite preview` of dist/), run in CI after
// the bundle is built. The signed-in measurements live in playwright.config.ts.
const port = 4173

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.smoke.spec.ts",
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  forbidOnly: !!process.env.CI,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${port}`,
  },
  webServer: {
    command: `pnpm exec vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
