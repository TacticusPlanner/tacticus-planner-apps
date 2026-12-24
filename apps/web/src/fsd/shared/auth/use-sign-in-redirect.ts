import { useCallback } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "@workspace/ui/lib/toast"

import { AuthError, PromptValue } from "@azure/msal-browser"
import type { RedirectRequest } from "@azure/msal-browser"
import { useMsal } from "@azure/msal-react"

import { takePendingRedirect } from "./auth-journal"
import {
  currentPath,
  forgetQuietRenewal,
  leaveForSession,
  loginRequest,
  recordInteractiveRedirect,
} from "./authentication"
import { setLeavingPage } from "./leaving-page"
import { apiSignInAvailable } from "./session-api"
import { useSilentSignInStatus } from "./silent-sign-in"
import { useAuthInteractionInProgress } from "./use-signed-in-account"

function returnPath(): string {
  const path = currentPath()
  return path === "/" ? "/home" : path
}

/** The bare landing page stays browsable once signed in (spec: landing-page), so signing in from it
 *  returns to Home instead; any other start page, `/?next=…` included, is returned to as is. */
function signInRequest(): RedirectRequest {
  return returnPath() === currentPath()
    ? loginRequest
    : {
        ...loginRequest,
        redirectStartPage: new URL(returnPath(), window.location.origin).href,
      }
}

/** Sign-up opens the identity provider's create-account step directly; it returns like sign-in.
 *  `create` replaces an armed fresh-login prompt: the create-account page is always fresh. */
function signUpRequest(): RedirectRequest {
  return { ...signInRequest(), prompt: PromptValue.CREATE }
}

/** Starts the sign-in or sign-up redirect from a signed-out entry point (public top bar, landing hero).
 *  `disabled` while a sign-in is under way; `checkingSignIn` while the silent restore runs. */
export function useSignInRedirect() {
  const { t } = useTranslation()
  const { instance } = useMsal()
  const disabled = useAuthInteractionInProgress()
  const silentSignInStatus = useSilentSignInStatus()

  const start = useCallback(
    async (request: RedirectRequest) => {
      setLeavingPage(true)
      forgetQuietRenewal()
      const throughApi = await apiSignInAvailable()
      recordInteractiveRedirect("user", {
        method: "unknown",
        freshLogin: request.prompt === PromptValue.LOGIN,
        ...(throughApi ? { via: "session" } : {}),
      })
      if (throughApi) {
        leaveForSession({ returnPath: returnPath(), prompt: request.prompt })
        return
      }
      void instance.loginRedirect(request).catch((error: unknown) => {
        takePendingRedirect()
        setLeavingPage(false)
        if (error instanceof AuthError) {
          console.error("[MSAL] sign-in failed", {
            errorCode: error.errorCode,
            message: error.message,
          })
        } else {
          console.error("[MSAL] sign-in failed", error)
        }

        toast.error(t("auth.error"))
      })
    },
    [instance, t]
  )
  const signIn = useCallback(() => void start(signInRequest()), [start])
  const signUp = useCallback(() => void start(signUpRequest()), [start])

  return {
    signIn,
    signUp,
    disabled,
    checkingSignIn: silentSignInStatus === "checking",
  }
}
