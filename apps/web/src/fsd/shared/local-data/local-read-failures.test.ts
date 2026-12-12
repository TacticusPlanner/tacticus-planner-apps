import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { QueryClient } from "@tanstack/react-query"

import {
  describeLocalRead,
  failureBatchWindowMs,
  maxFailureBatchesPerPageLoad,
  recordLocalReadFailure,
  recordLocalReadSuccess,
  reportLocalDataReset,
  resetLocalReadFailures,
  retryFailedLocalReads,
  setLocalDataReporter,
  watchLocalReadFailures,
} from "./local-read-failures"
import type { LocalDataReporter } from "./local-read-failures"

function fakeReporter() {
  return {
    readFailed: vi.fn<LocalDataReporter["readFailed"]>(),
    reset: vi.fn<LocalDataReporter["reset"]>(),
  }
}

const unknownError = Object.assign(new Error("lost"), { name: "UnknownError" })

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  resetLocalReadFailures()
  vi.useRealTimers()
})

describe("describeLocalRead", () => {
  it("names a read by source and key, without a composite read's ids", () => {
    expect(describeLocalRead(["local", "catalog", "raids"])).toBe(
      "catalog:raids"
    )
    expect(
      describeLocalRead(["local", "composite", "inventory", "abc-123"])
    ).toBe("composite:inventory")
  })
})

describe("local read failure reporting", () => {
  it("sends failures that happen together as one batch", () => {
    const reporter = fakeReporter()
    setLocalDataReporter(reporter)

    recordLocalReadFailure("catalog:lres", unknownError)
    recordLocalReadFailure("player:characters", unknownError)
    recordLocalReadFailure("catalog:events-calendar", new Error("x"))
    vi.advanceTimersByTime(failureBatchWindowMs)

    expect(reporter.readFailed).toHaveBeenCalledExactlyOnceWith({
      reads: ["catalog:lres", "player:characters", "catalog:events-calendar"],
      errorNames: ["UnknownError", "UnknownError", "Error"],
    })
  })

  it("sends each read once per page load, however often it fails again", () => {
    const reporter = fakeReporter()
    setLocalDataReporter(reporter)

    recordLocalReadFailure("catalog:lres", unknownError)
    vi.advanceTimersByTime(failureBatchWindowMs)
    recordLocalReadFailure("catalog:lres", unknownError)
    vi.advanceTimersByTime(failureBatchWindowMs)

    expect(reporter.readFailed).toHaveBeenCalledOnce()
  })

  it("caps the batches sent in one page load", () => {
    const reporter = fakeReporter()
    setLocalDataReporter(reporter)

    for (let index = 0; index < maxFailureBatchesPerPageLoad + 3; index++) {
      recordLocalReadFailure(`catalog:dataset-${index}`, unknownError)
      vi.advanceTimersByTime(failureBatchWindowMs)
    }

    expect(reporter.readFailed).toHaveBeenCalledTimes(
      maxFailureBatchesPerPageLoad
    )
  })

  it("holds failures from before a reporter exists and sends them once one registers", () => {
    recordLocalReadFailure("catalog:lres", unknownError)
    vi.advanceTimersByTime(failureBatchWindowMs)

    const reporter = fakeReporter()
    setLocalDataReporter(reporter)
    vi.advanceTimersByTime(failureBatchWindowMs)

    expect(reporter.readFailed).toHaveBeenCalledWith({
      reads: ["catalog:lres"],
      errorNames: ["UnknownError"],
    })
  })

  it("reports a reset with how many reads were failing", () => {
    const reporter = fakeReporter()
    setLocalDataReporter(reporter)
    recordLocalReadFailure("catalog:lres", unknownError)
    recordLocalReadFailure("player:characters", unknownError)
    recordLocalReadSuccess("player:characters")

    reportLocalDataReset("blocked")

    expect(reporter.reset).toHaveBeenCalledWith({
      outcome: "blocked",
      failingReadCount: 1,
    })
  })
})

describe("watchLocalReadFailures", () => {
  it("records failed local reads from the query cache and retries only those", async () => {
    vi.useRealTimers()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    watchLocalReadFailures(queryClient)
    const reporter = fakeReporter()
    setLocalDataReporter(reporter)
    const failingRead = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(unknownError)
      .mockResolvedValue("ok")
    const healthyRead = vi.fn(() => Promise.resolve("ok"))
    const serverRead = vi.fn(() => Promise.reject(new Error("500")))

    await queryClient
      .query({
        queryKey: ["local", "catalog", "lres"],
        queryFn: failingRead,
      })
      .catch(() => {})
    await queryClient.query({
      queryKey: ["local", "player", "characters"],
      queryFn: healthyRead,
    })
    await queryClient
      .query({ queryKey: ["goals"], queryFn: serverRead })
      .catch(() => {})

    reportLocalDataReset("deleted")
    expect(reporter.reset).toHaveBeenCalledWith({
      outcome: "deleted",
      failingReadCount: 1,
    })

    retryFailedLocalReads()
    await vi.waitFor(() =>
      expect(
        queryClient.getQueryState(["local", "catalog", "lres"])?.status
      ).toBe("success")
    )
    expect(failingRead).toHaveBeenCalledTimes(2)
    expect(healthyRead).toHaveBeenCalledOnce()

    reportLocalDataReset("deleted")
    expect(reporter.reset).toHaveBeenLastCalledWith({
      outcome: "deleted",
      failingReadCount: 0,
    })
  })
})
