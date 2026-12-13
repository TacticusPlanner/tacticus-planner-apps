import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Pressable } from "@workspace/ui/components/pressable"

import { requestNavigationSearch } from "@/shared/lib"

import { useHomeItemTap } from "../../model/use-home-analytics"

/** Looks like a search field; a tap opens the Menu's search with the keyboard up. */
export function HomeSearchField() {
  const { t } = useTranslation()
  const tap = useHomeItemTap()
  return (
    <Pressable
      className="flex h-12 w-full items-center gap-3 rounded-xl border bg-card px-4 text-left text-base text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      data-testid="home-search"
      onClick={() => {
        tap("search", "search")
        requestNavigationSearch()
      }}
    >
      <Search aria-hidden="true" className="size-icon shrink-0" />
      <span className="truncate">{t("home.phone.search")}</span>
    </Pressable>
  )
}
