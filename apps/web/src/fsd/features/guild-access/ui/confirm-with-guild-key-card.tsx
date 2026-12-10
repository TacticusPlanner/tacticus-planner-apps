import { useState } from "react"
import type { SubmitEvent } from "react"
import { useTranslation } from "react-i18next"
import { useMutation } from "@tanstack/react-query"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Spinner } from "@workspace/ui/components/spinner"

import { confirmGuildClaimWithKey } from "@/entities/guild"
import type { RegisteredGuild } from "@/entities/guild"

import { confirmWithKeyErrorMessage } from "../model/confirm-with-key-error"
import { GuildApiKeySteps } from "./guild-api-key-steps"

type Props = {
  onConfirmed: (guild: RegisteredGuild) => void
}

/**
 * Lets a Leader or Co-Leader whose claim waits confirm themselves with a working Guild API key, even when the guild
 * already has a confirmed leader. The API only checks the key; the guild keeps its stored one.
 */
export function ConfirmWithGuildKeyCard({ onConfirmed }: Props) {
  const { t } = useTranslation()
  const [apiKey, setApiKey] = useState("")
  const confirmation = useMutation({ mutationFn: confirmGuildClaimWithKey })
  const errorMessage = confirmWithKeyErrorMessage(confirmation.error, t)

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const trimmed = apiKey.trim()
    if (!trimmed) return

    confirmation.mutate(
      { guildApiToken: trimmed },
      {
        onSuccess: (updated) => {
          setApiKey("")
          onConfirmed(updated)
        },
      }
    )
  }

  return (
    <Card data-testid="guild-confirm-with-key">
      <CardHeader>
        <CardTitle>{t("guild.settings.confirmWithKey.title")}</CardTitle>
        <CardDescription>
          {t("guild.settings.confirmWithKey.description")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          aria-label={t("guild.settings.confirmWithKey.title")}
          onSubmit={handleSubmit}
        >
          <FieldGroup>
            <GuildApiKeySteps />
            <Field data-invalid={Boolean(errorMessage)}>
              <FieldLabel htmlFor="guild-confirm-with-key">
                {t("guild.settings.confirmWithKey.label")}
              </FieldLabel>
              <FieldContent>
                <Input
                  id="guild-confirm-with-key"
                  aria-invalid={Boolean(errorMessage)}
                  autoComplete="off"
                  placeholder={t("guild.settings.apiKey.placeholder")}
                  type="password"
                  value={apiKey}
                  onChange={(event) => {
                    setApiKey(event.target.value)
                    if (!confirmation.isIdle) confirmation.reset()
                  }}
                />
              </FieldContent>
              {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}
            </Field>

            <Button
              className="self-start"
              disabled={confirmation.isPending || !apiKey.trim()}
              type="submit"
            >
              {confirmation.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : null}
              {confirmation.isPending
                ? t("guild.settings.confirmWithKey.confirming")
                : t("guild.settings.confirmWithKey.confirm")}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
