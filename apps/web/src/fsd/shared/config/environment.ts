type EnvironmentVariableName =
  | "VITE_API_BASE_URL"
  | "VITE_API_SCOPE"
  | "VITE_MSAL_AUTHORITY"
  | "VITE_MSAL_CLIENT_ID"
  | "VITE_MSAL_TENANT_ID"

export function getRequiredEnvironmentValue(name: EnvironmentVariableName) {
  // Typed as set, but this is the check that it was.
  const value = (import.meta.env[name] as string | undefined)?.trim()

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }

  return value
}

export type AppEnvironment = "local" | "staging" | "production"

// `vite dev` runs in "development" mode; `vite build --mode staging`/`--mode production` (see the
// app's build:staging/build:production scripts) set MODE to match, loading .env.staging/.env.production
// respectively. Anything else (e.g. a plain `vite build` with no --mode) falls back to "local".
function getAppEnvironment(): AppEnvironment {
  const mode = import.meta.env.MODE
  if (mode === "staging") return "staging"
  if (mode === "production") return "production"
  return "local"
}

export const appEnvironment: AppEnvironment = getAppEnvironment()

// The UI Kit showcase page is a dev/QA aid — available locally and on staging, hidden in production.
export const isUiKitEnabled = getAppEnvironment() !== "production"

// Phone navigation V2 (page picker header, 5-slot bottom bar) ships behind a build-time flag that
// only .env.staging sets, so reviewers can try it on staging before it replaces today's phone nav.
export const isMobileNavV2Enabled =
  import.meta.env.VITE_MOBILE_NAV_V2 === "true"

// Tacticus Planner Link (the desktop helper that serves the game's local progress file) ships behind
// a build-time flag that only .env.staging sets: the Link icon, dialog and "From your game file" lines.
export const isTacticusLinkEnabled =
  import.meta.env.VITE_TACTICUS_LINK === "true"
