export const connectedAppKeys = {
  all: () => ["connected-apps"] as const,
  list: () => [...connectedAppKeys.all(), "list"] as const,
  request: (request: string) =>
    [...connectedAppKeys.all(), "request", request] as const,
}
