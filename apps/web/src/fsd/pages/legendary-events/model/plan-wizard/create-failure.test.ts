import { describe, expect, it } from "vitest"

import { ApiError } from "@/shared/api"

import {
  NoProjectError,
  PlanChangedError,
  createFailureReason,
} from "./create-failure"

describe("createFailureReason", () => {
  it.each([
    [new ApiError(400, "", { issueCode: "goalLimitReached" }), "goalLimit"],
    [
      new ApiError(400, "", { issueCode: "projectLimitReached" }),
      "projectLimit",
    ],
    [
      new ApiError(400, "", { issueCode: "legendaryEventTeamLimitReached" }),
      "teamLimit",
    ],
    [new ApiError(409, "", { issueCode: "slotOccupied" }), "goalExists"],
    [new ApiError(400, "", { issueCode: "validation" }), "rejected"],
    [new ApiError(401, ""), "signedOut"],
    [new ApiError(429, ""), "rateLimited"],
    [new ApiError(503, ""), "server"],
    [new ApiError(0, "Failed to fetch"), "network"],
    [new TypeError("Failed to fetch"), "network"],
    [new NoProjectError(), "noProject"],
    [new PlanChangedError(), "planChanged"],
    [new Error("?"), "other"],
  ])("names %o", (error, reason) => {
    expect(createFailureReason(error)).toBe(reason)
  })
})
