import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const config = JSON.parse(
  readFileSync(
    new URL("../public/staticwebapp.config.json", import.meta.url),
    "utf8"
  )
)
const redirectRoute = config.routes.find(
  ({ route }) => route === "/redirect.html"
)

describe.each([
  ["every document", config.globalHeaders],
  ["the sign-in redirect page", redirectRoute.headers],
])("Content-Security-Policy on %s", (_name, headers) => {
  it("lets the feedback widget fetch the data: URL of an annotated screenshot", () => {
    const connectSrc = headers["Content-Security-Policy"]
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .find(([name]) => name === "connect-src")

    expect(connectSrc).toContain("data:")
  })
})
