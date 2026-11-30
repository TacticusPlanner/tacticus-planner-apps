import { useTranslation } from "react-i18next"

import { numberFormat } from "@/shared/lib"

/** "$9.99": an offer's US store price. */
export function useOfferPrice() {
  const { i18n } = useTranslation()
  const price = numberFormat(i18n.language, {
    style: "currency",
    currency: "USD",
  })
  return (cents: number) => price.format(cents / 100)
}
