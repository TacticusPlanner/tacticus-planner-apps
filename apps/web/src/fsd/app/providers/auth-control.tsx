import { Suspense, lazy, useCallback, useState } from "react"
import type { ComponentType, ReactNode } from "react"
import { useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerTitle,
  DrawerTrigger,
} from "@workspace/ui/components/drawer"
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Spinner } from "@workspace/ui/components/spinner"
import { Pressable } from "@workspace/ui/components/pressable"
import { toast } from "@workspace/ui/lib/toast"

import { AuthError } from "@azure/msal-browser"
import { useMsal } from "@azure/msal-react"

import {
  AccountAvatar,
  AccountCard,
  GuestAccountMenu,
  GuestAuthButtons,
} from "@/widgets/account-menu"
import { ManageAccountDialog } from "@/features/account"
import type { ManageAccountTab } from "@/features/account"
import {
  InstallAppDialog,
  useAppInstall,
  useInstallGuide,
  useInstallGuideRequest,
} from "@/widgets/app-install"
import { useCurrentUser } from "@/entities/account"
import {
  signOut,
  useAuthInteractionInProgress,
  useIsAuthenticated,
  useRequestApiAccessOnce,
  useSignedInAccount,
} from "@/shared/auth"
import { useFeatureFlag } from "@/shared/feature-flags"
import { TourButton, useTourControlledPopoverOpen } from "@/shared/tour"

import { useAccountSettingsRequest } from "./account-settings-request"
import { useUserJot } from "./userjot-provider"
import { hasNode, isStaleBuildError, reportError } from "@/shared/lib"
import { TruncatedText } from "@/shared/ui"

type AuthOperation = "api-access" | "sign-out"

function logAuthenticationError(operation: AuthOperation, error: unknown) {
  const message = `[MSAL] ${operation} failed`

  if (error instanceof AuthError) {
    console.error(message, {
      correlationId: error.correlationId || undefined,
      errorCode: error.errorCode,
      message: error.message,
      name: error.name,
      stack: error.stack,
      subError: error.subError || undefined,
    })
    return
  }

  if (error instanceof Error) {
    console.error(message, {
      message: error.message,
      name: error.name,
      stack: error.stack,
    })
    return
  }

  console.error(message, { value: String(error) })
}

// Idle until the player opens one from the account menu, so neither is part of the shell's chunk. A
// chunk that fails to load renders nothing (and is reported) rather than taking the shell down;
// a stale build reloads through the `vite:preloadError` listener.
function NoDialog() {
  return null
}
const noDialog = (operation: string) => (error: unknown) => {
  if (!isStaleBuildError(error)) reportError(error, operation)
  return { default: NoDialog }
}
type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void }
const ExportDataDialog = lazy(() =>
  import("@/widgets/data-export").then(
    (m) => ({ default: m.ExportDataDialog }),
    noDialog("export dialog load")
  )
)
const ConnectedAppsDialog = lazy<ComponentType<DialogProps>>(() =>
  import("@/widgets/connected-apps").then(
    (m) => ({ default: m.ConnectedAppsDialog }),
    noDialog("connected apps dialog load")
  )
)

export function AuthControl() {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const { instance } = useMsal()
  const isAuthenticated = useIsAuthenticated()
  const isInteractionInProgress = useAuthInteractionInProgress()
  const account = useSignedInAccount()
  const { state: accountState } = useCurrentUser()
  const {
    open: openUserJot,
    openChangelog,
    status: feedbackStatus,
    unreadCount,
  } = useUserJot()
  const hasUnread = unreadCount > 0
  const feedbackUnavailable =
    feedbackStatus === "failed"
      ? t("nav.quickActions.feedbackUnavailable")
      : undefined
  const navigate = useNavigate()
  const [isManageAccountOpen, setIsManageAccountOpen] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const connectedAppsEnabled = useFeatureFlag("ConnectedApps")
  const [isConnectedAppsOpen, setIsConnectedAppsOpen] = useState(false)
  const [manageAccountTab, setManageAccountTab] =
    useState<ManageAccountTab>("integration")
  const [menuOpen, setMenuOpen] = useTourControlledPopoverOpen()
  // Navigation search's Account settings action opens the same dialog as the account menu's row.
  useAccountSettingsRequest(() => {
    setManageAccountTab("integration")
    setIsManageAccountOpen(true)
  })
  const install = useAppInstall()
  const installGuide = useInstallGuide("accountMenu", install)
  // Navigation search's Install app action opens the same guide as the account menu's row.
  useInstallGuideRequest(() => installGuide.openGuide("search"))
  const handleSignOut = () => {
    if (!account) return
    void signOut(instance, account.id).catch((error: unknown) => {
      logAuthenticationError("sign-out", error)
      toast.error(t("auth.error"))
    })
  }

  const onApiAccessError = useCallback(
    (error: unknown) => {
      logAuthenticationError("api-access", error)
      toast.error(t("auth.error"))
    },
    [t]
  )
  const reauthenticating = useRequestApiAccessOnce(
    accountState.status === "error" ? accountState.error : undefined,
    onApiAccessError
  )
  // Until /account answers (or while the re-authentication redirect it triggered is starting) the
  // planner identity is unknown: show a loading identity, not the neutral label plus the provider
  // email, which reads like a different (wrong) account during a slow sign-in.
  const identityPending = accountState.status === "loading" || reauthenticating

  if (!isAuthenticated || !account) {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <GuestAccountMenu
          changelogUnavailable={feedbackUnavailable}
          onChangelog={openChangelog}
          onRoadmap={() => openUserJot({ to: "roadmap" })}
          onOpenChange={setMenuOpen}
          open={menuOpen}
        />
        <GuestAuthButtons />
      </div>
    )
  }

  const currentUser =
    accountState.status === "success" ? accountState.user : null
  // Only the confirmed name is public identity: the provider's name/username can be email-like, so
  // it is never a fallback here.
  const accountName = currentUser?.displayName ?? t("auth.account")
  const accountEmail = account.email
  const signInMethod = account.method
  const applicationAccountId = currentUser?.applicationUserId ?? null

  const dialogs = (
    <>
      <ManageAccountDialog
        initialTab={manageAccountTab}
        onOpenChange={setIsManageAccountOpen}
        open={isManageAccountOpen}
      />
      <InstallAppDialog
        install={install}
        onOpenChange={installGuide.setGuideOpen}
        open={installGuide.guideOpen}
        runPrompt={installGuide.runPrompt}
      />
      {isExportOpen ? (
        <Suspense fallback={null}>
          <ExportDataDialog
            onConnectTacticus={() => {
              setIsExportOpen(false)
              setManageAccountTab("integration")
              setIsManageAccountOpen(true)
            }}
            onOpenChange={setIsExportOpen}
            open
          />
        </Suspense>
      ) : null}
      {isConnectedAppsOpen ? (
        <Suspense fallback={null}>
          <ConnectedAppsDialog onOpenChange={setIsConnectedAppsOpen} open />
        </Suspense>
      ) : null}
    </>
  )

  const openManageAccount = (tab: ManageAccountTab) => {
    setManageAccountTab(tab)
    setIsManageAccountOpen(true)
    setMenuOpen(false)
  }

  const goToV1Import = () => {
    setMenuOpen(false)
    void navigate("/account/v1-import")
  }

  const accountCard = (tourRow?: ReactNode) => (
    <AccountCard
      accountEmail={accountEmail}
      signInMethod={signInMethod}
      identityPending={identityPending}
      accountName={accountName}
      applicationAccountId={applicationAccountId}
      canEditName={currentUser !== null}
      className={
        hasNode(tourRow) ? "**:data-[slot=menu-row]:min-h-11" : undefined
      }
      onEditName={() => openManageAccount("profile")}
      onFeedback={() => {
        setMenuOpen(false)
        openUserJot({ to: "feedback" })
      }}
      onChangelog={() => {
        setMenuOpen(false)
        openChangelog()
      }}
      onRoadmap={() => {
        setMenuOpen(false)
        openUserJot({ to: "roadmap" })
      }}
      changelogUnread={hasUnread}
      feedbackUnavailable={feedbackUnavailable}
      onImportV1={goToV1Import}
      onExportData={() => {
        setMenuOpen(false)
        setIsExportOpen(true)
      }}
      onConnectedApps={
        connectedAppsEnabled
          ? () => {
              setMenuOpen(false)
              setIsConnectedAppsOpen(true)
            }
          : undefined
      }
      onInstallApp={
        install.canInstall
          ? () => {
              setMenuOpen(false)
              installGuide.openGuide()
            }
          : undefined
      }
      onOpenAccountSettings={() => openManageAccount("integration")}
      onExternalLink={() => setMenuOpen(false)}
      onSignOut={handleSignOut}
      signOutDisabled={isInteractionInProgress}
      tourRow={tourRow}
    />
  )

  if (isMobile) {
    return (
      <div className="flex items-center" data-testid="auth-account">
        <Drawer direction="bottom" onOpenChange={setMenuOpen} open={menuOpen}>
          <DrawerTrigger asChild>
            <Pressable
              aria-busy={identityPending || undefined}
              aria-label={t("auth.userMenu")}
              className="relative rounded-full"
              data-testid="auth-account-trigger"
            >
              <AccountAvatar
                applicationAccountId={applicationAccountId}
                className="size-10"
                displayName={accountName}
                pending={identityPending}
              />
              {/* Unread changelog activity shows on the header's What's new button and on the
                  drawer's Changelog row. */}
            </Pressable>
          </DrawerTrigger>
          <DrawerContent
            className="h-dvh max-h-dvh p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] before:inset-0 before:rounded-none"
            data-testid="auth-account-drawer"
          >
            <DrawerTitle className="sr-only">
              {identityPending ? t("auth.accountLoading") : accountName}
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              {identityPending
                ? t("auth.accountLoading")
                : (accountEmail ?? t(`auth.signedInWith.${signInMethod}`))}
            </DrawerDescription>
            <div className="flex-1 overflow-y-auto p-4">
              {accountCard(
                <TourButton
                  className="h-8 w-full justify-start px-2 font-normal"
                  onStarted={() => setMenuOpen(false)}
                  variant="ghost"
                />
              )}
            </div>
            <DrawerFooter className="border-t px-6 py-4">
              <DrawerClose asChild>
                <Button className="w-full" variant="outline">
                  {t("common.close")}
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
        {dialogs}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1" data-testid="auth-account">
      <Popover onOpenChange={setMenuOpen} open={menuOpen}>
        <PopoverTrigger asChild>
          <Pressable
            aria-busy={identityPending || undefined}
            aria-label={t("auth.userMenu")}
            className="flex max-w-56 min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
            data-testid="auth-account-trigger"
          >
            <AccountAvatar
              applicationAccountId={applicationAccountId}
              className="size-8 shrink-0 text-xs"
              displayName={accountName}
              pending={identityPending}
            />
            <div
              className="hidden min-w-0 text-left leading-tight lg:block"
              data-testid="auth-account-panel"
            >
              {identityPending ? (
                <div
                  className="flex items-center gap-1 text-xs"
                  data-testid="auth-account-loading"
                  role="status"
                >
                  <Spinner aria-hidden="true" className="size-icon-sm" />
                  {t("auth.accountLoading")}
                </div>
              ) : (
                <TruncatedText data-testid="auth-account-name">
                  {accountName}
                </TruncatedText>
              )}
            </div>
          </Pressable>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-72 gap-2"
          collisionPadding={8}
          side="bottom"
        >
          <PopoverArrow />
          {accountCard()}
        </PopoverContent>
      </Popover>
      {dialogs}
    </div>
  )
}
