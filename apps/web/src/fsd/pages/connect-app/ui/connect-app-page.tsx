import type { ReactNode } from "react"
import { Clock3, TriangleAlert, Undo2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Link, useLocation } from "react-router"
import { Alert, AlertTitle } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import { toast } from "@workspace/ui/lib/toast"

import { useAnswerConnectRequest, useConnectRequest } from "@/entities/account"
import { usePageHead } from "@/shared/lib"
import { ErrorAlert } from "@/shared/ui"

const THIS_COMPUTER = new Set(["localhost", "127.0.0.1"])

/**
 * Where an AI app sends the player to be connected (spec: connected-apps): names the app and what it
 * may read, and takes the answer back to the app either way. It stands outside the app shell, so
 * nothing but the question is on screen.
 */
export function ConnectAppPage() {
  const { t } = useTranslation()
  // The API reads the app's request, so it travels as it came.
  const { search: request } = useLocation()
  const { data, error, isFetching, refetch } = useConnectRequest(request)
  usePageHead({ title: t("connectApp.pageTitle"), noindex: true })

  if (request === "" || data === null) return <InvalidRequest />

  if (data) {
    return (
      <Question
        host={data.redirectHost}
        name={data.name}
        // A new request starts over: its buttons must not stay off from the last answer.
        key={request}
        request={request}
      />
    )
  }

  if (error && !isFetching) {
    return (
      <Column>
        <ErrorAlert onRetry={() => void refetch()}>
          {t("connectApp.loadFailed")}
        </ErrorAlert>
      </Column>
    )
  }

  return (
    <div
      className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
      role="status"
    >
      <Spinner aria-hidden="true" />
      {t("connectApp.loading")}
    </div>
  )
}

function Question({
  host,
  name,
  request,
}: {
  host: string
  name: string
  request: string
}) {
  const { t } = useTranslation()
  const answer = useAnswerConnectRequest(request)
  // The buttons stay off once answered: the browser is already leaving for the app.
  const sending = answer.isPending || answer.isSuccess
  // The host may carry a port; URL drops it.
  const onThisComputer = THIS_COMPUTER.has(new URL(`http://${host}`).hostname)

  const send = (approve: boolean) =>
    answer.mutate(approve, {
      onSuccess: (redirectUrl) => {
        if (redirectUrl !== null) window.location.assign(redirectUrl)
      },
      onError: () => toast.error(t("connectApp.answerFailed")),
    })

  return (
    <Column>
      <header className="flex flex-col gap-1.5">
        <Title>{t("connectApp.title", { name })}</Title>
        <p className="text-sm text-muted-foreground">
          {t("connectApp.access", { name })}
        </p>
      </header>
      <ul className="flex flex-col gap-3 text-sm">
        <Fact icon={<Clock3 aria-hidden="true" />}>
          {t("connectApp.duration")}
        </Fact>
        {onThisComputer ? null : (
          <Fact icon={<Undo2 aria-hidden="true" />}>
            {t("connectApp.returnsTo", { host })}
          </Fact>
        )}
      </ul>
      {onThisComputer ? (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>{t("connectApp.onThisComputer", { name })}</AlertTitle>
        </Alert>
      ) : null}
      <div className="flex gap-2 max-md:*:flex-1 md:justify-end">
        <Button
          disabled={sending}
          onClick={() => send(false)}
          variant="outline"
        >
          {t("connectApp.cancel")}
        </Button>
        <Button disabled={sending} onClick={() => send(true)}>
          {sending && answer.variables ? <Spinner /> : null}
          {t("connectApp.connect", { name })}
        </Button>
      </div>
    </Column>
  )
}

function InvalidRequest() {
  const { t } = useTranslation()

  return (
    <Column>
      <header className="flex flex-col gap-1.5">
        <Title>{t("connectApp.invalidTitle")}</Title>
        <p className="text-sm text-muted-foreground">
          {t("connectApp.invalidBody")}
        </p>
      </header>
      <Button asChild className="self-start" variant="outline">
        <Link to="/home">{t("notFound.goHome")}</Link>
      </Button>
    </Column>
  )
}

function Column({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-6 md:py-12">
      {children}
    </div>
  )
}

function Title({ children }: { children: ReactNode }) {
  return (
    // eslint-disable-next-line no-restricted-syntax -- This page runs outside the app shell.
    <h1 className="font-heading text-xl font-medium">{children}</h1>
  )
}

function Fact({ children, icon }: { children: ReactNode; icon: ReactNode }) {
  return (
    <li className="flex gap-2 [&_svg]:size-icon [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
      {icon}
      <span>{children}</span>
    </li>
  )
}
