/** The app path of a roster shared by `token`. */
export function sharedRosterPath(token: string) {
  return `/shared/roster/${encodeURIComponent(token)}`
}

/** The full link a player copies to share their roster, on this app's own origin. */
export function sharedRosterUrl(
  token: string,
  origin = window.location.origin
) {
  return `${origin}${sharedRosterPath(token)}`
}
