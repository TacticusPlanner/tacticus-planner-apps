import type { CaptureResult, Properties } from "posthog-js"

/**
 * Share of users whose events of each high-volume stream are sent (spec: product-analytics,
 * "High-volume events are sampled per user"). The project is on PostHog's free tier, capped at
 * 1M events a month; these are its highest-volume streams, and they answer their questions just as
 * well from a sample.
 */
export const SAMPLE_RATES = {
  webVitals: 0.25,
  routineAuthStep: 0.05,
  nextTokenShown: 0.2,
  legendaryEventTabViewed: 0.25,
  mobileNavTapped: 0.1,
} as const

// Steps that only say the cached sign-in worked as usual (about 59% of auth_step). Failures,
// renewals and redirects, the steps a sign-in problem shows up in, are always sent.
function isRoutineAuthStep(properties: Properties): boolean {
  const { step, outcome } = properties
  if (step === "restore_cache") return outcome === "success"
  if (step === "restore_frame") {
    return outcome === "success" || outcome === "skipped"
  }
  return step === "quiet_renewal_skipped"
}

/** The share of users an event is sent for: 1 for every event that is not sampled. */
export function sampleRateOf(event: string, properties: Properties): number {
  switch (event) {
    case "$web_vitals": {
      return SAMPLE_RATES.webVitals
    }
    case "legendary_event_next_token_shown": {
      return SAMPLE_RATES.nextTokenShown
    }
    case "legendary_event_tab_viewed": {
      return SAMPLE_RATES.legendaryEventTabViewed
    }
    case "mobile_nav_tapped": {
      return SAMPLE_RATES.mobileNavTapped
    }
    case "auth_step": {
      return isRoutineAuthStep(properties) ? SAMPLE_RATES.routineAuthStep : 1
    }
    default: {
      return 1
    }
  }
}

// FNV-1a with murmur3's finaliser: a stable 32-bit hash, so a user falls in the same bucket on
// every visit and device. The finaliser spreads ids that differ only in their last characters
// across the whole range; FNV-1a alone leaves their top bits close together.
function bucketOf(key: string): number {
  let hash = 0x81_1c_9d_c5
  for (const char of key) {
    hash ^= char.codePointAt(0) ?? 0
    hash = Math.imul(hash, 0x01_00_01_93)
  }
  hash ^= hash >>> 16
  hash = Math.imul(hash, 0x85_eb_ca_6b)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0xc2_b2_ae_35)
  hash ^= hash >>> 16
  return (hash >>> 0) / 2 ** 32
}

/**
 * Whether a user's events of one stream are sent at `rate`. The bucket is drawn per stream, so
 * the users sampled for one stream are not the same users for every other.
 */
export function isSampledIn(
  stream: string,
  distinctId: string,
  rate: number
): boolean {
  return rate >= 1 || bucketOf(`${stream}:${distinctId}`) < rate
}

/**
 * `before_send` step: drops a sampled event for users outside its sample, and tags the rest with
 * `sample_rate` so counts can be scaled back up (count / sample_rate). Sampling is per user, not
 * per event, so a sampled user's journey stays whole.
 */
export function sampleCapture(
  result: CaptureResult | null
): CaptureResult | null {
  if (!result) return null
  const rate = sampleRateOf(result.event, result.properties)
  if (rate >= 1) return result
  const distinctId = String(result.properties.distinct_id ?? "")
  if (!isSampledIn(result.event, distinctId, rate)) return null
  result.properties.sample_rate = rate
  return result
}
