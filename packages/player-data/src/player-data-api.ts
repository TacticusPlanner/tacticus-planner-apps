import { isPlayerDataChunkKey } from "./chunk-keys"
import {
  PlayerDataKeyRejectedError,
  PlayerDataRateLimitError,
  tacticusApiKeyForbiddenIssueCode,
} from "./player-data-errors"
import {
  playerDataChunkEnvelopeMetaSchema,
  playerDataChunkPayloadSchemas,
  playerDataManifestSchema,
} from "./player-data.schema"
import type {
  PlayerDataChunkEnvelope,
  PlayerDataChunkKey,
  PlayerDataManifest,
  PlayerDataManifestChunk,
} from "./player-data.dto"

export type PlayerDataClient = {
  triggerSync: () => Promise<PlayerDataManifest>
  getChunk: (chunk: PlayerDataManifestChunk) => Promise<PlayerDataChunkEnvelope>
}

/** `fetch` that adds the signed-in player's credentials. */
export type AuthorizedFetch = (url: URL, init: RequestInit) => Promise<Response>

const syncPath = "/api/v1/player-data/sync"

/** Whether a failed sync is the API's 422 `tacticusApiKeyForbidden`: Tacticus refused the saved key. */
async function isKeyRejected(response: Response): Promise<boolean> {
  if (response.status !== 422) return false
  try {
    const body: unknown = await response.json()
    return (
      typeof body === "object" &&
      body !== null &&
      (body as { issueCode?: unknown }).issueCode ===
        tacticusApiKeyForbiddenIssueCode
    )
  } catch {
    return false
  }
}

/**
 * Authenticated HTTP client for the per-profile player-data API. Unlike the anonymous game-catalog
 * client, every request is made as the signed-in player: the caller supplies the `authorizedFetch` that
 * adds the credentials, so this package stays decoupled from how the app signs in. Every response is
 * zod-validated at this (untrusted) boundary; a malformed payload throws.
 */
export class PlayerDataHttpClient implements PlayerDataClient {
  private readonly baseUrl: string
  private readonly authorizedFetch: AuthorizedFetch

  constructor(baseUrl: string, authorizedFetch: AuthorizedFetch) {
    const trimmed = baseUrl.trim()

    if (!trimmed) {
      throw new Error("PlayerDataHttpClient requires a non-empty base URL.")
    }

    this.baseUrl = trimmed
    this.authorizedFetch = authorizedFetch
  }

  async triggerSync(): Promise<PlayerDataManifest> {
    const response = await this.request(syncPath, { method: "POST" })

    if (response.status === 429) {
      const seconds = Number(response.headers.get("Retry-After") ?? NaN)
      throw new PlayerDataRateLimitError(seconds > 0 ? seconds : undefined)
    }

    if (!response.ok) {
      if (await isKeyRejected(response)) {
        throw new PlayerDataKeyRejectedError()
      }
      throw new Error(
        `PlayerData sync request failed with status ${response.status}.`
      )
    }

    const parsed = playerDataManifestSchema.safeParse(await response.json())

    if (!parsed.success) {
      throw new Error(
        `PlayerData sync response failed validation: ${parsed.error.message}`
      )
    }

    return parsed.data
  }

  async getChunk(
    chunk: PlayerDataManifestChunk
  ): Promise<PlayerDataChunkEnvelope> {
    const response = await this.request(chunk.url)

    if (!response.ok) {
      throw new Error(
        `PlayerData chunk '${chunk.key}' request failed with status ${response.status}.`
      )
    }

    const envelope = playerDataChunkEnvelopeMetaSchema.safeParse(
      await response.json()
    )

    if (!envelope.success) {
      throw new Error(
        `PlayerData chunk '${chunk.key}' envelope failed validation: ${envelope.error.message}`
      )
    }

    if (envelope.data.chunkKey !== chunk.key) {
      throw new Error(
        `PlayerData chunk response key '${envelope.data.chunkKey}' did not match requested key '${chunk.key}'.`
      )
    }

    if (!isPlayerDataChunkKey(chunk.key)) {
      throw new Error(`PlayerData chunk '${chunk.key}' is not a known chunk.`)
    }

    const payload = playerDataChunkPayloadSchemas[
      chunk.key as PlayerDataChunkKey
    ].safeParse(envelope.data.data)

    if (!payload.success) {
      throw new Error(
        `PlayerData chunk '${chunk.key}' failed validation: ${payload.error.message}`
      )
    }

    return { ...envelope.data, data: payload.data }
  }

  private async request(
    path: string,
    init: RequestInit = {}
  ): Promise<Response> {
    // Chunk paths come from the sync manifest; the credentials must only ever reach the API itself.
    const url = new URL(path, this.baseUrl)
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error(`Refusing to send credentials to ${url.origin}`)
    }

    return this.authorizedFetch(url, init)
  }
}
