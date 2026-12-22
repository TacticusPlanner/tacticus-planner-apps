import { getRequiredEnvironmentValue } from "@/shared/config"

/** The address a player pastes into an AI app to connect it (spec: connected-apps). */
export function mcpServerUrl(): string {
  return `${getRequiredEnvironmentValue("VITE_API_BASE_URL").replace(/\/$/, "")}/mcp`
}
