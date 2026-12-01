/** The December 2026 V2 survey (Google Form), linked from Home until it closes. */
export const V2_SURVEY_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSfQMS7DDvJIRBEFKdkQTXyVyknzKiSxPaErGj2MrJEwx_S3hQ/viewform"

/** The form stops taking answers at this instant, so the banner hides itself without a release. */
export const V2_SURVEY_ENDS_AT_MS = Date.parse("2026-12-06T23:59:00Z")

/** Whether the survey still takes answers at `nowMs`. */
export function isV2SurveyOpen(nowMs: number): boolean {
  return nowMs < V2_SURVEY_ENDS_AT_MS
}
