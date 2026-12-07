import { Link } from "react-router"
import { useTranslation } from "react-i18next"

import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import { campaignPath } from "../../model/campaigns/campaign-library"
import type {
  CampaignLibraryEntry,
  CampaignLibrarySection,
} from "../../model/campaigns/campaign-library"
import { useCampaignLabels } from "../../model/campaigns/use-campaign-labels"

const SECTIONS: readonly CampaignLibrarySection[] = ["campaigns", "events"]

/** Every campaign in two sections, Campaigns then Campaign events; each card opens the campaign's
 *  page. */
export function CampaignsList({
  entries,
}: {
  entries: readonly CampaignLibraryEntry[]
}) {
  const { t } = useTranslation("library")
  return (
    <div className="flex flex-col gap-6" data-testid="campaigns-list">
      {SECTIONS.map((section) => {
        const items = entries.filter((entry) => entry.section === section)
        if (items.length === 0) return null
        const title = t(`campaigns.sections.${section}`)
        return (
          <section
            aria-label={title}
            className="flex flex-col gap-3"
            data-testid={`campaigns-section-${section}`}
            key={section}
          >
            <h2 className="text-sm font-medium">{title}</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((entry) => (
                <li key={entry.slug}>
                  <CampaignCard entry={entry} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function CampaignCard({ entry }: { entry: CampaignLibraryEntry }) {
  const { t } = useTranslation("library")
  const labels = useCampaignLabels()
  const number = useNumberFormat()
  return (
    <Link
      className="flex items-center gap-3 rounded-lg border interactive-surface p-3"
      data-testid={`campaign-card-${entry.slug}`}
      to={campaignPath(entry.slug)}
    >
      {entry.icon ? (
        <EntityIcon
          alt=""
          className="shrink-0"
          size="icon-2xl"
          src={entry.icon}
        />
      ) : null}
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">{labels.name(entry)}</span>
        <span className="text-xs text-muted-foreground">
          {t("campaigns.battleCount", {
            count: entry.battles.length,
            formatted: number.format(entry.battles.length),
          })}
        </span>
      </span>
    </Link>
  )
}
