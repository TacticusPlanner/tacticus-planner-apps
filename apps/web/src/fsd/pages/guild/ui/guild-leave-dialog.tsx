import { useTranslation } from "react-i18next"
import { useMutation } from "@tanstack/react-query"
import { FieldError } from "@workspace/ui/components/field"

import { leaveGuild } from "@/entities/guild"
import { ApiError } from "@/shared/api"
import { ConfirmationDialog } from "@/shared/ui"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onLeft: () => void
}

/**
 * Confirms leaving the caller's guild in Planner (`DELETE guild/membership`), offered to every role. It only
 * unlinks the caller, with no Tacticus call, so it is the way out when the guild's stored key no longer works;
 * the guild stays for its other members, and its next sync links a player still in it again.
 */
export function GuildLeaveDialog({ open, onOpenChange, onLeft }: Props) {
  const { t } = useTranslation()
  const leave = useMutation({
    mutationFn: leaveGuild,
    onSuccess: () => {
      onOpenChange(false)
      onLeft()
    },
  })

  const error = leave.error
  const errorMessage = !error
    ? null
    : error instanceof ApiError && error.issueCode === "concurrency"
      ? t("guild.leave.errors.concurrency")
      : error instanceof ApiError
        ? error.message
        : t("guild.leave.genericError")

  const handleCancel = () => {
    leave.reset()
    onOpenChange(false)
  }

  return (
    <ConfirmationDialog
      cancelLabel={t("common.cancel")}
      confirmLabel={t("guild.leave.submit")}
      confirmTestId="guild-leave-submit"
      data-testid="guild-leave-dialog"
      description={t("guild.leave.description")}
      onCancel={handleCancel}
      onConfirm={() => leave.mutate()}
      open={open}
      pending={leave.isPending}
      title={t("guild.leave.title")}
    >
      {errorMessage ? (
        <FieldError data-testid="guild-leave-error">{errorMessage}</FieldError>
      ) : null}
    </ConfirmationDialog>
  )
}
