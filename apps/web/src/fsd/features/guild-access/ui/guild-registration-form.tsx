import { useState } from "react"
import type { SubmitEvent } from "react"
import { Link } from "react-router"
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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Spinner } from "@workspace/ui/components/spinner"

import { registerGuild } from "@/entities/guild"
import type { RegisteredGuild } from "@/entities/guild"
import { ApiError, apiIssue } from "@/shared/api"

import { GuildApiKeySteps } from "./guild-api-key-steps"

type Props = {
  onRegistered: (guild: RegisteredGuild) => void
  showGuildManagementLink: boolean
}

export function GuildRegistrationForm({
  onRegistered,
  showGuildManagementLink,
}: Props) {
  const { t } = useTranslation()
  const [token, setToken] = useState("")
  const registration = useMutation({ mutationFn: registerGuild })
  const errorMessage = registration.error
    ? apiIssue(registration.error, "guildVerificationRequired")
      ? t("guild.unregistered.verificationRequired")
      : registration.error instanceof ApiError
        ? registration.error.message
        : t("guild.unregistered.genericError")
    : null

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    const trimmed = token.trim()
    if (!trimmed) return

    registration.mutate(
      { guildApiToken: trimmed },
      {
        onSuccess: (guild) => {
          setToken("")
          onRegistered(guild)
        },
      }
    )
  }

  return (
    <Card data-testid="guild-unregistered">
      <CardHeader>
        <CardTitle>{t("guild.unregistered.title")}</CardTitle>
        <CardDescription className="flex flex-col gap-2">
          <p>{t("guild.unregistered.description")}</p>
          <p>{t("guild.unregistered.leaderPrompt")}</p>
          <p>{t("guild.unregistered.memberNote")}</p>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form data-testid="guild-registration-form" onSubmit={handleSubmit}>
          <FieldGroup>
            <GuildApiKeySteps />
            <Field data-invalid={Boolean(errorMessage)}>
              <FieldLabel htmlFor="guild-api-token">
                {t("guild.unregistered.tokenLabel")}
              </FieldLabel>
              <FieldContent>
                <Input
                  id="guild-api-token"
                  data-testid="guild-api-token-input"
                  aria-invalid={Boolean(errorMessage)}
                  autoComplete="off"
                  placeholder={t("guild.unregistered.tokenPlaceholder")}
                  type="password"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                />
                <FieldDescription>
                  {t("guild.unregistered.eligibility")}
                </FieldDescription>
              </FieldContent>
              {errorMessage ? (
                <FieldError data-testid="guild-registration-error">
                  {errorMessage}
                </FieldError>
              ) : null}
            </Field>

            {errorMessage ? (
              <div
                className="flex flex-col items-start gap-2"
                data-testid="guild-registration-handoff"
              >
                <p className="text-sm text-muted-foreground">
                  {t("guild.unregistered.handoff")}
                </p>
                {showGuildManagementLink ? (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/guild">{t("guild.openManagement")}</Link>
                  </Button>
                ) : null}
              </div>
            ) : null}

            <Button
              data-testid="guild-register-submit"
              disabled={registration.isPending || !token.trim()}
              type="submit"
            >
              {registration.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : null}
              {registration.isPending
                ? t("guild.unregistered.registering")
                : t("guild.unregistered.register")}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
