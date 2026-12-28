import { useId, useState } from "react"
import { Check, Copy } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { toast } from "@workspace/ui/lib/toast"

import {
  mcpServerUrl,
  useConnectedApps,
  useDisconnectApp,
} from "@/entities/account"
import type { ConnectedApp } from "@/entities/account"
import { formatRelativeTime } from "@/shared/lib"
import {
  ConfirmationDialog,
  ErrorAlert,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

/** Connected apps (spec: connected-apps): the address that connects an AI app, and the apps that can
 *  read the player's data now, each with a way to end that. */
export function ConnectedAppsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const apps = useConnectedApps()
  const disconnect = useDisconnectApp()
  const [confirming, setConfirming] = useState<ConnectedApp | null>(null)

  const confirmDisconnect = () => {
    if (!confirming) return
    disconnect.mutate(confirming.id, {
      onSuccess: () =>
        toast.success(
          t("connectedApps.disconnected", { name: confirming.name })
        ),
      onError: () => toast.error(t("connectedApps.disconnectFailed")),
      onSettled: () => setConfirming(null),
    })
  }

  return (
    <>
      <ResponsiveDialog
        data-testid="connected-apps-dialog"
        onOpenChange={onOpenChange}
        open={open}
        width="narrow"
      >
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            {t("connectedApps.title")}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {t("connectedApps.description")}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="gap-6">
          <ServerAddress />
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">
              {t("connectedApps.listTitle")}
            </h3>
            {apps.isPending ? (
              <Skeleton
                className="h-12 w-full motion-reduce:animate-none"
                data-testid="connected-apps-loading"
              />
            ) : apps.isError ? (
              <ErrorAlert onRetry={() => void apps.refetch()}>
                {t("connectedApps.loadFailed")}
              </ErrorAlert>
            ) : apps.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("connectedApps.empty")}
              </p>
            ) : (
              <ul className="flex flex-col divide-y">
                {apps.data.map((app) => (
                  <ConnectedAppRow
                    app={app}
                    key={app.id}
                    onDisconnect={() => setConfirming(app)}
                  />
                ))}
              </ul>
            )}
          </section>
        </ResponsiveDialogBody>
        <ResponsiveDialogFooter>
          <Button onClick={() => onOpenChange(false)}>
            {t("connectedApps.done")}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialog>
      <ConfirmationDialog
        cancelLabel={t("connectedApps.cancel")}
        confirmLabel={t("connectedApps.disconnect")}
        description={t("connectedApps.disconnectBody", {
          name: confirming?.name,
        })}
        onCancel={() => setConfirming(null)}
        onConfirm={confirmDisconnect}
        open={confirming !== null}
        pending={disconnect.isPending}
        title={t("connectedApps.disconnectTitle", { name: confirming?.name })}
      />
    </>
  )
}

function ServerAddress() {
  const { t } = useTranslation()
  const id = useId()
  const [copied, setCopied] = useState(false)
  const url = mcpServerUrl()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      toast.error(t("connectedApps.copyFailed"))
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t("connectedApps.addressLabel")}</Label>
      <div className="flex gap-2">
        <Input
          aria-describedby={`${id}-help`}
          className="font-mono text-xs"
          id={id}
          onFocus={(event) => event.target.select()}
          readOnly
          value={url}
        />
        <Button onClick={() => void copy()} variant="outline">
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? t("connectedApps.copied") : t("connectedApps.copy")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground" id={`${id}-help`}>
        {t("connectedApps.addressHelp")}
      </p>
    </div>
  )
}

function ConnectedAppRow({
  app,
  onDisconnect,
}: {
  app: ConnectedApp
  onDisconnect: () => void
}) {
  const { t, i18n } = useTranslation()
  const ago = (time: string) =>
    formatRelativeTime(Date.parse(time), i18n.language)

  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{app.name}</p>
        <p className="text-xs text-muted-foreground">
          {t("connectedApps.connectedAt", { when: ago(app.connectedAt) })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("connectedApps.lastUsedAt", { when: ago(app.lastUsedAt) })}
        </p>
      </div>
      <Button
        aria-label={t("connectedApps.disconnectApp", { name: app.name })}
        onClick={onDisconnect}
        variant="outline"
      >
        {t("connectedApps.disconnect")}
      </Button>
    </li>
  )
}
