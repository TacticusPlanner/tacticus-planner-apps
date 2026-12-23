import type { ComponentProps } from "react"
import { Tag } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Button } from "@workspace/ui/components/button"

/** "See offers": from a unit or an event page to what the game sells for it. */
export function OffersLink({
  to,
  ...props
}: { to: string } & Pick<ComponentProps<typeof Button>, "size" | "className">) {
  const { t } = useTranslation()
  return (
    <Button asChild data-testid="offers-link" variant="outline" {...props}>
      <Link to={to}>
        <Tag aria-hidden="true" />
        {t("offersLink")}
      </Link>
    </Button>
  )
}
