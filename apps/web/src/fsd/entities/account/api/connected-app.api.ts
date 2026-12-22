import { ApiError, apiClient, unwrap } from "@/shared/api"

import type { ConnectRequest, ConnectedApp } from "../model/connected-app"

export function getConnectedApps(
  signal?: AbortSignal
): Promise<readonly ConnectedApp[]> {
  return unwrap(apiClient().GET("/api/v1/connected-apps", { signal }))
}

/** Ends the app's access at once; an app that is not connected is not an error. */
export async function disconnectApp(id: string): Promise<void> {
  await unwrap(
    apiClient().DELETE("/api/v1/connected-apps/{id}", {
      params: { path: { id } },
    })
  )
}

/** What `request` asks for, or null when it is expired or was never one of ours (404). */
export async function getConnectRequest(
  request: string,
  signal?: AbortSignal
): Promise<ConnectRequest | null> {
  try {
    return await unwrap(
      apiClient().GET("/api/v1/connected-apps/request", {
        params: { query: { request } },
        signal,
      })
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

/** Sends the player's answer and returns the address the browser continues at, which takes the
 *  answer back to the app; null when the request expired meanwhile (404). */
export async function answerConnectRequest(answer: {
  request: string
  approve: boolean
}): Promise<string | null> {
  try {
    const { redirectUrl } = await unwrap(
      apiClient().POST("/api/v1/connected-apps/request", { body: answer })
    )
    return redirectUrl
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}
