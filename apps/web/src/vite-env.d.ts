/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_VERSION?: string
  readonly VITE_API_BASE_URL: string
  readonly VITE_API_SCOPE: string
  readonly VITE_MSAL_AUTHORITY: string
  readonly VITE_MSAL_CLIENT_ID: string
  readonly VITE_MSAL_TENANT_ID: string
  readonly VITE_ANALYTICS_ENABLED?: string
  readonly VITE_POSTHOG_PROJECT_TOKEN?: string
  readonly VITE_POSTHOG_HOST?: string
  readonly VITE_USERJOT_PROJECT_ID?: string
  /** "true" shows the guild role switch in a non-development build (staging); the API allows it outside Production. */
  readonly VITE_GUILD_TESTING_SWITCHES?: string
  /** "true" turns on the phone navigation V2 (page picker header, 5-slot bottom bar). Set in .env.staging only. */
  readonly VITE_MOBILE_NAV_V2?: string
  readonly VITE_TACTICUS_LINK?: string
  /** Set for builds by vite.config.ts: the catalog image folder's tree hash. */
  readonly VITE_GAME_ASSETS_VERSION?: string
  /** Any value prints the goal contrast matrix in goal-contrast-audit.test.ts. */
  readonly VITE_AUDIT_PRINT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
