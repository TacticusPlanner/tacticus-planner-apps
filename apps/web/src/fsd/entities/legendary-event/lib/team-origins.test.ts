// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"

import { rememberTeamOrigin, takeTeamOrigin } from "./team-origins"

describe("team origins (LE audit 4, X1)", () => {
  afterEach(() => localStorage.clear())

  it("remembers how a team was made until it is taken", () => {
    rememberTeamOrigin("lysander", "t1", "wizard")
    rememberTeamOrigin("lysander", "t2", "suggestion")
    expect(takeTeamOrigin("lysander", "t1")).toBe("wizard")
    expect(takeTeamOrigin("lysander", "t1")).toBe("unknown")
    expect(takeTeamOrigin("other", "t2")).toBe("unknown")
    expect(takeTeamOrigin("lysander", "t2")).toBe("suggestion")
  })
})
