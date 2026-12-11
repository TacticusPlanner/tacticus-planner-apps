import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { NumberStepper, SegmentedControl } from "@/shared/ui"

import type {
  TokenBands,
  TokensColourBy,
  TokensLegendEntry,
} from "../../model/tokens-view"
import { BAND_FILL, HATCH_CLASS } from "./tokens-tone"

/**
 * The Tokens settings bar: Colour by, the viewer's Full spend at and Warn below, and the legend. With personal bands
 * off the steppers show the guild's, disabled.
 */
export function TokensSettingsBar({
  colourBy,
  onColourByChange,
  bands,
  ownBands,
  canSetBands,
  maxTokens,
  onBandsChange,
  onClearOwnBands,
  legend,
}: {
  colourBy: TokensColourBy
  onColourByChange: (colourBy: TokensColourBy) => void
  /** The bands shown, clamped to the newest season. */
  bands: TokenBands
  ownBands: boolean
  canSetBands: boolean
  maxTokens: number
  onBandsChange: (bands: TokenBands) => void
  onClearOwnBands: () => void
  legend: readonly TokensLegendEntry[]
}) {
  const { t } = useTranslation("guildPerformance")
  const stepper = (
    key: "fullSpendAt" | "warnBelow",
    value: number,
    onChange: (value: number) => void
  ) => (
    <span className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{t(`tokens.${key}`)}</span>
      <NumberStepper
        data-testid={`tokens-${key}`}
        disabled={!canSetBands}
        labels={{
          value: t(`tokens.${key}`),
          decrease: t("tokens.decrease"),
          increase: t("tokens.increase"),
        }}
        max={maxTokens}
        min={0}
        onChange={(next) => onChange(next ?? 0)}
        value={value}
      />
    </span>
  )

  return (
    <section
      aria-label={t("tokens.settingsLabel")}
      className="flex flex-col gap-3 rounded-lg border bg-card p-3 md:flex-row md:flex-wrap md:items-center md:gap-x-6"
      data-testid="tokens-settings"
    >
      <SegmentedControl<TokensColourBy>
        label={t("tokens.colourBy")}
        onValueChange={onColourByChange}
        options={[
          { value: "Thresholds", label: t("tokens.thresholds") },
          { value: "Gradient", label: t("tokens.gradient") },
        ]}
        testId="tokens-colour-by"
        value={colourBy}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {stepper("fullSpendAt", bands.fullSpendAt, (fullSpendAt) =>
          onBandsChange({
            fullSpendAt,
            warnBelow: Math.min(bands.warnBelow, fullSpendAt),
          })
        )}
        {stepper("warnBelow", bands.warnBelow, (warnBelow) =>
          onBandsChange({
            fullSpendAt: bands.fullSpendAt,
            warnBelow: Math.min(warnBelow, bands.fullSpendAt),
          })
        )}
        {!canSetBands ? (
          <span
            className="text-xs text-muted-foreground"
            data-testid="tokens-set-by-leaders"
          >
            {t("tokens.setByLeaders")}
          </span>
        ) : ownBands ? (
          <Button
            data-testid="tokens-use-guild-bands"
            onClick={onClearOwnBands}
            size="sm"
            variant="ghost"
          >
            {t("tokens.useGuildBands")}
          </Button>
        ) : null}
      </div>
      <TokensLegend entries={legend} />
    </section>
  )
}

function TokensLegend({ entries }: { entries: readonly TokensLegendEntry[] }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <ul
      aria-label={t("tokens.legendLabel")}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground md:ml-auto"
      data-testid="tokens-legend"
    >
      {entries.map((entry) => (
        <li
          className="flex items-center gap-1.5"
          key={entry.kind === "band" ? entry.band : entry.kind}
        >
          <span
            aria-hidden
            className={cn(
              "size-3 shrink-0 rounded-sm",
              entry.kind === "band"
                ? BAND_FILL[entry.band]
                : entry.kind === "hatch"
                  ? cn("border", HATCH_CLASS)
                  : "bg-linear-to-r from-band-below to-band-above"
            )}
          />
          {entry.kind === "band"
            ? t(`tokens.legend.${entry.band}`, {
                from: entry.from,
                to: entry.to,
              })
            : t(`tokens.legend.${entry.kind}`)}
        </li>
      ))}
    </ul>
  )
}
