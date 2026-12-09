import { Link } from "react-router"
import type { To } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { COLLECTION_ORIGIN_PATH } from "@/entities/unit"
import type { UnitOrigin } from "@/entities/unit"

type NavTarget = { to: To; name: string; state: unknown }

/**
 * The unit page's top bar: back (labelled by where it goes), the Library breadcrumb, and prev/next
 * with the unit's position. Back goes to the page's list unless the unit was opened from Collection.
 * The page tour button lives in the app header, as on every page. Every control keeps its text
 * label on mobile too (ui-style-guide: no icon-only controls). On a phone the breadcrumb and the
 * step chevrons are dropped and the bar stays on one row ("14 of 30" no longer pushes the steps
 * onto a second line); a long back label shortens with an ellipsis if the phone is narrower still.
 */
export function UnitNavBar({
  back: listBack,
  origin,
  breadcrumb,
  previous,
  next,
  position,
  isMobile,
}: {
  /** The page's own list, the back target unless `origin` says otherwise. */
  back: { to: string; label: string }
  origin?: UnitOrigin
  /** Section names, then the unit's name (shown last, in bold). */
  breadcrumb: readonly string[]
  previous?: NavTarget
  next?: NavTarget
  /** "2 of 4", or nothing when the unit isn't in the order. */
  position?: string
  isMobile: boolean
}) {
  const { t } = useTranslation(["library", "common"])
  const back =
    origin?.kind === "collection"
      ? {
          to: COLLECTION_ORIGIN_PATH,
          label: t("common:myGame.tabs.collection"),
        }
      : listBack

  const stepButton = (
    target: NavTarget | undefined,
    direction: "previous" | "next"
  ) => {
    const Icon = direction === "previous" ? ChevronLeft : ChevronRight
    const label = target
      ? t(`unit.nav.${direction}Unit`, { name: target.name })
      : t(`unit.nav.${direction}`)
    const icon = isMobile ? null : <Icon aria-hidden="true" />
    const content = (
      <>
        {direction === "previous" && icon}
        {t(`unit.nav.${direction}`)}
        {direction === "next" && icon}
      </>
    )
    if (!target) {
      return (
        <Button
          variant="outline"
          disabled
          aria-label={label}
          data-testid={`unit-nav-${direction}`}
        >
          {content}
        </Button>
      )
    }
    return (
      <Button asChild variant="outline">
        <Link
          to={target.to}
          state={target.state}
          aria-label={label}
          data-testid={`unit-nav-${direction}`}
        >
          {content}
        </Link>
      </Button>
    )
  }

  const crumbs = breadcrumb.slice(0, -1)
  const current = breadcrumb.at(-1)

  return (
    <nav
      aria-label={t("unit.nav.label")}
      className={cn(
        "flex items-center border-b bg-card px-4 py-3 md:px-6",
        isMobile ? "flex-nowrap gap-x-3" : "flex-wrap gap-x-4 gap-y-2"
      )}
      data-testid="unit-nav-bar"
    >
      <Button asChild className="min-w-0 shrink" variant="outline">
        <Link
          to={back.to}
          aria-label={t("unit.nav.backTo", { label: back.label })}
          data-testid="unit-nav-back"
        >
          <ArrowLeft aria-hidden="true" />
          <span className="truncate">{back.label}</span>
        </Link>
      </Button>
      {isMobile ? null : (
        <p className="min-w-0 truncate text-sm text-muted-foreground">
          {crumbs.map((crumb) => (
            <span key={crumb}>
              {crumb}
              <span aria-hidden="true"> / </span>
            </span>
          ))}
          <span className="font-semibold text-foreground">{current}</span>
        </p>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1.5 md:gap-2">
        {stepButton(previous, "previous")}
        {position ? (
          <span
            className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
            data-testid="unit-nav-position"
          >
            {position}
          </span>
        ) : null}
        {stepButton(next, "next")}
      </div>
    </nav>
  )
}
