import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { NumberStepper, SegmentedControl } from "@/shared/ui"

import type { TokenBands, TokensColourBy } from "../../model/tokens-view"

/**
 * The Tokens fields of the page's Settings dialog: Colour by, and the viewer's Full spend at and Warn below. With
 * personal bands off the steppers show the guild's, disabled. `disabled` while a change can't be saved.
 */
export function TokensSettingsFields({
  colourBy,
  onColourByChange,
  bands,
  ownBands,
  canSetBands,
  maxTokens,
  onBandsChange,
  onClearOwnBands,
  disabled,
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
  disabled: boolean
}) {
  const { t } = useTranslation("guildPerformance")
  const stepper = (
    key: "fullSpendAt" | "warnBelow",
    value: number,
    onChange: (value: number) => void
  ) => (
    <span className="flex items-center justify-between gap-2 text-sm">
      <span>{t(`tokens.${key}`)}</span>
      <NumberStepper
        data-testid={`tokens-${key}`}
        disabled={disabled || !canSetBands}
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
      className="flex flex-col gap-3 rounded-xl border p-3"
      data-testid="tokens-settings"
    >
      <SegmentedControl<TokensColourBy>
        label={t("tokens.colourBy")}
        onValueChange={onColourByChange}
        options={[
          { value: "Thresholds", label: t("tokens.thresholds"), disabled },
          { value: "Gradient", label: t("tokens.gradient"), disabled },
        ]}
        testId="tokens-colour-by"
        value={colourBy}
      />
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
        <p
          className="text-xs text-muted-foreground"
          data-testid="tokens-set-by-leaders"
        >
          {t("tokens.setByLeaders")}
        </p>
      ) : ownBands ? (
        <Button
          className="self-start"
          disabled={disabled}
          onClick={onClearOwnBands}
          variant="outline"
        >
          {t("tokens.useGuildBands")}
        </Button>
      ) : null}
    </section>
  )
}
