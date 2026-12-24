import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { EntityIcon, FLOATING_BAR_SURFACE } from "@/shared/ui"

import type { EventShopController } from "../../model/event-shop/use-event-shop-controller"
import type { EventShopFormat } from "../../model/event-shop/use-event-shop-format"
import { totalsBarView } from "../../model/event-shop/totals-bar.view-model"

/**
 * The sticky bottom control: on tablet the "Shopping list" button that opens the drawer, on phone the
 * "List total" bar that opens Plan. Both show the list total (bought + still to buy), how it compares
 * with the event's free income (or the first week that goes over it), and the Needs review count.
 */
export function EventShopShoppingListTotalsBar({
  controller,
  format,
  kind,
  onActivate,
}: {
  controller: EventShopController
  format: EventShopFormat
  kind: "button" | "bar"
  onActivate: () => void
}) {
  const { t } = useTranslation("eventShops")
  const view = totalsBarView(
    controller.event,
    controller.list,
    controller.todayIndex
  )
  const amount = format.number(view.total)
  const review = controller.list.needsReview.length
  const icon = (
    <EntityIcon
      size="icon"
      alt=""

      src={format.currencyIcon(controller.event.currency)}
    />
  )

  // An ended event has nothing left to buy: the bar leads with what is left to review, or goes.
  const ended = controller.list.ended
  if (ended && review === 0) return null

  return (
    <div
      className={cn(
        "sticky z-30 flex justify-end",
        // Phone: above the mobile bottom navigation, clear of the floating action button.
        kind === "bar"
          ? "bottom-[calc(var(--mobile-nav-height)+1rem)] mr-17"
          : "bottom-4"
      )}
    >
      <Pressable
        // The shared floating bar surface, readable over any page content in both themes.
        className={cn(
          FLOATING_BAR_SURFACE,
          "flex min-h-12 flex-wrap items-center gap-x-2 px-4 py-2 text-sm font-semibold"
        )}
        data-testid={
          kind === "button"
            ? "event-shop-list-button"
            : "event-shop-list-total-bar"
        }
        onClick={onActivate}
      >
        {ended ? null : icon}
        <span>
          {ended
            ? t("list.title")
            : kind === "button"
              ? t("list.button", { amount })
              : t("list.totalBar", { amount })}
        </span>
        {ended || view.freeLeft === null ? null : (
          <span
            className={cn(
              "text-xs font-normal",
              view.freeLeft < 0 || view.weekOver
                ? "text-warning-foreground"
                : "text-muted-foreground"
            )}
            data-testid="event-shop-list-total-free"
          >
            {view.weekOver
              ? t("list.freeOverInWeek", {
                  amount: format.number(view.weekOver.over),
                  week: view.weekOver.week,
                })
              : t(view.freeLeft < 0 ? "list.freeOver" : "list.freeLeft", {
                  amount: format.number(Math.abs(view.freeLeft)),
                })}
          </span>
        )}
        {review > 0 ? (
          <span className="rounded-full bg-warning-foreground px-2 py-0.5 text-xs font-semibold text-background">
            {t("list.toReview", { count: review })}
          </span>
        ) : null}
      </Pressable>
    </div>
  )
}
