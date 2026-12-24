import { useTranslation } from "react-i18next"
import { gemIcon } from "@workspace/game-catalog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import type { RefillOption } from "../../model/hre-get-ready"

/** The energy refills bought each day. Get ready and the points estimate share the choice. */
export function RefillSelect({
  id,
  refills,
  value,
  onChange,
}: {
  /** Also its test id. */
  id: string
  refills: readonly RefillOption[]
  /** The picked option's key. */
  value: string
  onChange: (refills: string) => void
}) {
  return (
    <Select onValueChange={onChange} value={value}>
      <SelectTrigger className="w-full" data-testid={id} id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {refills.map((option) => (
          <SelectItem key={option.key} value={option.key}>
            <RefillLabel option={option} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function RefillLabel({ option }: { option: RefillOption }) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  if (option.key === "none") return <>{t("payoff.ready.refillNone")}</>
  if (option.gems.length === 0) return <>{t("payoff.ready.refillAd")}</>
  return (
    <span className="flex items-center gap-1">
      {t("payoff.ready.refillGems", {
        gems: option.gems.map((gems) => numbers.format(gems)).join(" + "),
      })}
      <EntityIcon
        alt={t("payoff.ready.blackstone")}
        size="icon"
        src={gemIcon()}
      />
    </span>
  )
}
