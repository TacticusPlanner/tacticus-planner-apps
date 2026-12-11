import { LogIn, Settings } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"

import { GuestPreferencesCard } from "@/widgets/account-menu"
import { useSignInRedirect } from "@/shared/auth"
import {
  PageTourButton,
  TourButton,
  useTourControlledPopoverOpen,
} from "@/shared/tour"
import { PageHeaderSettingsSlot } from "@/shared/ui"

import { AuthControl } from "../providers/auth-control"
import { useUserJot } from "../providers/userjot-provider"
import { AppLogo, AppLogoHomeLink, EnvironmentBadge } from "./app-logo"
import type { NavItem } from "./nav-items"
import { SectionActions } from "./section-actions"
import { SectionTabs } from "./section-tabs"
import { PAGE_HEADING_ID } from "./use-focus-page-heading"

export function MobileHeader({
  activeSection,
  isAuthenticated,
  pageDescription,
  pageTitle,
}: {
  activeSection: NavItem | undefined
  isAuthenticated: boolean
  pageDescription: string | undefined
  pageTitle: string | undefined
}) {
  const { t } = useTranslation()

  return (
    <header
      className="sticky top-0 z-40 border-b bg-topbar pt-[env(safe-area-inset-top)]"
      data-slot="mobile-header"
      data-testid="mobile-header"
    >
      <div className="flex h-20 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <AppLogoHomeLink
            className="relative shrink-0 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            isAuthenticated={isAuthenticated}
          >
            <AppLogo className="size-10" />
            <EnvironmentBadge className="absolute top-full left-1/2 -translate-x-1/2 -translate-y-1 bg-background" />
          </AppLogoHomeLink>
          <div className="flex min-w-0 flex-col">
            <h1
              className="truncate text-xl font-semibold tracking-tight outline-hidden"
              id={PAGE_HEADING_ID}
              tabIndex={-1}
            >
              {pageTitle ?? t("app.name")}
            </h1>
            {/* Two lines rather than one cut mid-word: the title and two caption lines still
                fit the 5rem bar (LE audit 3, G2). */}
            {pageTitle && pageDescription ? (
              <span className="line-clamp-2 text-xs text-muted-foreground">
                {pageDescription}
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {/* Renders only on a page that registered its own tour - the app-wide navigation tour
              lives on the "Show me around" button inside the account menu. */}
          <SectionActions item={activeSection} />
          <PageHeaderSettingsSlot />
          <PageTourButton iconOnly />
          {!isAuthenticated ? (
            <>
              <MobileGuestSignIn />
              <MobileGuestSettings />
            </>
          ) : (
            <AuthControl />
          )}
        </div>
      </div>
      {activeSection?.children && activeSection.children.length > 0 ? (
        <div className="border-t px-4 py-1.5" data-slot="mobile-section-tabs">
          <SectionTabs item={activeSection} />
        </div>
      ) : null}
    </header>
  )
}

export function MobileGuestSignIn() {
  const { t } = useTranslation()
  const { checkingSignIn, disabled, signIn } = useSignInRedirect()

  return (
    <Button disabled={disabled} onClick={signIn} size="sm">
      <LogIn />
      {checkingSignIn ? t("auth.checkingSignIn") : t("auth.signIn")}
    </Button>
  )
}

export function MobileGuestSettings() {
  const { t } = useTranslation()
  const [open, setOpen] = useTourControlledPopoverOpen()
  const {
    open: openUserJot,
    openChangelog,
    status: feedbackStatus,
  } = useUserJot()

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <Button
          aria-label={t("settings.label")}
          data-testid="mobile-guest-settings"
          size="icon"
          variant="outline"
        >
          <Settings />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-72 gap-2"
        data-testid="mobile-guest-settings-content"
      >
        <GuestPreferencesCard
          changelogUnavailable={
            feedbackStatus === "failed"
              ? t("nav.quickActions.feedbackUnavailable")
              : undefined
          }
          onChangelog={() => {
            setOpen(false)
            openChangelog()
          }}
          onRoadmap={() => {
            setOpen(false)
            openUserJot({ to: "roadmap" })
          }}
          tourRow={
            <TourButton
              className="h-8 w-full justify-start px-2 font-normal"
              variant="ghost"
            />
          }
        />
      </PopoverContent>
    </Popover>
  )
}
