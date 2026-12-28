import { useSignedInAccount } from "./use-signed-in-account"

export function useActiveAccountId() {
  return useSignedInAccount()?.id
}
