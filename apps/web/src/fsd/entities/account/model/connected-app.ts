import type { ApiSchemas as S } from "@/shared/api"

/** An AI app the player let read their planner data. */
export type ConnectedApp = S["ConnectedAppResponse"]

/** An app asking to be connected: its name and the host the browser returns to with the answer. */
export type ConnectRequest = S["ConnectRequestResponse"]
