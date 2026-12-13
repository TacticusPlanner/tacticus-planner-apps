import { LogIn, Megaphone, MessageSquareText, Settings } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"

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
import { useMobileNavTap } from "./mobile-nav-analytics"
import { MobilePagePicker } from "./mobile-page-picker"
import type { NavItem } from "./nav-items"
import { SectionActions } from "./section-actions"
import { SectionTabs } from "./section-tabs"
import { PAGE_HEADING_ID } from "./use-focus-page-heading"
import { useHeaderScrolled } from "./use-header-scrolled"

const HEADER_ICON_CLASS = "size-10 rounded-full"

/**
 * The phone header. Home: the logo and Beta (or Staging) badge, then Feedback, What's new, the
 * page tour and the account avatar. A section page: the page picker (section name over page name)
 * with the section's actions, Feedback and the page tour; the account lives on Home. Once the page
 * scrolls the 4rem row shrinks to 3rem (`data-scrolled`) and a 1rem bottom margin takes up the
 * difference, so the page under the header never moves when it shrinks or grows back (and the
 * page's height stays the same, so the browser has nothing to re-anchor). The section tab row under it shows only
 * on a page without its own top-level tabs (mobile-layout.css), so a page never stacks two rows.
 */
export function MobileHeader({
  activeSection,
  isAuthenticated,
  pageTitle,
  sectionTitle,
}: {
  activeSection: NavItem | undefined
  isAuthenticated: boolean
  pageTitle: string | undefined
  sectionTitle: string | undefined
}) {
  const { t } = useTranslation()
  const tap = useMobileNavTap()
  const scrolled = useHeaderScrolled()
  const title = pageTitle ?? t("app.name")
  const pickerSection =
    activeSection?.children && activeSection.children.length > 0
      ? activeSection
      : undefined
  const isHome = activeSection?.path === "/home"

  return (
    <header
      className="group/mobile-header sticky top-0 z-40 border-b bg-topbar pt-[env(safe-area-inset-top)] data-scrolled:mb-4"
      data-scrolled={scrolled ? "" : undefined}
      data-slot="mobile-header"
      data-testid="mobile-header"
    >
      <div
        className={cn(
          "flex items-center gap-1 pr-2 group-data-scrolled/mobile-header:h-12",
          pickerSection ? "h-16 pl-4" : "h-16 pl-3"
        )}
      >
        {pickerSection ? (
          <div className="flex min-w-0 flex-1 items-center">
            <MobilePagePicker
              onOpen={() => tap("pagePicker")}
              section={pickerSection}
              sectionLabel={sectionTitle ?? title}
              title={title}
            />
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <AppLogoHomeLink
              className="shrink-0 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              isAuthenticated={isAuthenticated}
            >
              <AppLogo className="size-10 group-data-scrolled/mobile-header:size-8" />
            </AppLogoHomeLink>
            {/* Home's name is the logo itself; other pages without a picker show their title. */}
            <h1
              className={cn(
                "truncate text-xl font-semibold tracking-tight outline-hidden group-data-scrolled/mobile-header:text-base",
                isHome && "sr-only"
              )}
              id={PAGE_HEADING_ID}
              tabIndex={-1}
            >
              {title}
            </h1>
            <EnvironmentBadge />
          </div>
        )}
        <div className="flex shrink-0 items-center gap-0.5">
          <SectionActions item={activeSection} />
          <PageHeaderSettingsSlot />
          {isAuthenticated ? (
            <MobileFeedbackButton onTap={() => tap("feedback")} />
          ) : null}
          {isAuthenticated && isHome ? (
            <MobileWhatsNewButton onTap={() => tap("whatsNew")} />
          ) : null}
          <PageTourButton className={HEADER_ICON_CLASS} iconOnly />
          {isAuthenticated ? null : (
            <>
              <MobileGuestSignIn />
              <MobileGuestSettings />
            </>
          )}
          {isAuthenticated && !pickerSection ? (
            <span
              className="pl-1"
              onClickCapture={(event) => {
                // React events bubble out of the account sheet's portal too: count the avatar only.
                if (event.currentTarget.contains(event.target as Node)) {
                  tap("account")
                }
              }}
            >
              <AuthControl />
            </span>
          ) : null}
        </div>
      </div>
      {pickerSection ? (
        <div className="border-t px-4 py-1.5" data-slot="mobile-section-tabs">
          <SectionTabs item={pickerSection} />
        </div>
      ) : null}
    </header>
  )
}

/** Opens the UserJot feedback board (also in the account sheet). */
function MobileFeedbackButton({ onTap }: { onTap: () => void }) {
  const { t } = useTranslation()
  const { open, status } = useUserJot()

  return (
    <IconButton
      className={HEADER_ICON_CLASS}
      disabledReason={
        status === "failed"
          ? t("nav.quickActions.feedbackUnavailable")
          : undefined
      }
      label={t("feedback.button")}
      onClick={() => {
        onTap()
        open()
      }}
    >
      <MessageSquareText />
    </IconButton>
  )
}

/** Opens the changelog; a dot marks unread posts (also in the account sheet). */
function MobileWhatsNewButton({ onTap }: { onTap: () => void }) {
  const { t } = useTranslation()
  const { openChangelog, status, unreadCount } = useUserJot()

  return (
    <span className="relative flex">
      <IconButton
        className={HEADER_ICON_CLASS}
        disabledReason={
          status === "failed"
            ? t("nav.quickActions.feedbackUnavailable")
            : undefined
        }
        label={t("feedback.changelog")}
        onClick={() => {
          onTap()
          openChangelog()
        }}
      >
        <Megaphone />
      </IconButton>
      {unreadCount > 0 ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive"
          data-testid="mobile-whats-new-unread-indicator"
        />
      ) : null}
    </span>
  )
}

function MobileGuestSignIn() {
  const { t } = useTranslation()
  const { checkingSignIn, disabled, signIn } = useSignInRedirect()

  return (
    <Button disabled={disabled} onClick={signIn} size="sm">
      <LogIn />
      {checkingSignIn ? t("auth.checkingSignIn") : t("auth.signIn")}
    </Button>
  )
}

function MobileGuestSettings() {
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
          className={HEADER_ICON_CLASS}
          data-testid="mobile-guest-settings"
          size="icon"
          variant="ghost"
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
