import { useQuery } from "@tanstack/react-query"

import { MINUTE_MS, useNow } from "@/shared/lib"

import { guildRaidPerformanceQueries } from "../api/guild-raid-performance.queries"
import { advanceReadiness } from "../lib/advance-readiness"
import type { AdvancedReadiness } from "../lib/advance-readiness"

const SECOND_MS = 1000

/** The monotonic clock in whole seconds: unlike the device's time, nobody can set it. */
const monotonicNow = () => Math.floor(performance.now() / SECOND_MS) * SECOND_MS

/** Whether a token or bomb arrives before the next two minute ticks, so the clock must count seconds. */
const arrivesSoon = ({ rows, nowMs }: AdvancedReadiness) =>
  rows.some((row) =>
    [row.tokens, row.bomb].some(
      (bucket) =>
        bucket?.nextAt != null &&
        Date.parse(bucket.nextAt) - nowMs < 2 * MINUTE_MS
    )
  )

/**
 * The guild's readiness, carried on while the page is open (spec: guild-performance-readiness): the last response
 * advanced by the time since it arrived. `live` is null until a response arrives.
 */
export function useLiveReadiness({ enabled = true } = {}) {
  const query = useQuery({
    ...guildRaidPerformanceQueries.readiness(),
    enabled,
  })
  const data = query.data
  const minuteClock = useNow(MINUTE_MS, monotonicNow)
  const fast =
    data !== undefined &&
    arrivesSoon(advanceReadiness(data.response, minuteClock - data.receivedAt))
  const clock = useNow(fast ? SECOND_MS : MINUTE_MS, monotonicNow)
  const live =
    data === undefined
      ? null
      : {
          ...advanceReadiness(data.response, clock - data.receivedAt),
          hitsObservedAt: data.response.hitsObservedAt,
        }
  return { query, live }
}
