import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { Spinner } from "@workspace/ui/components/spinner"

import { ApiError } from "@/shared/api"

import {
  GUILD_PLAYER_NAME_MAX,
  isDuplicateName,
} from "../model/guild-player-rows"
import type { GuildPlayerRow } from "../model/guild-player-rows"

/** Unsaved names by player id: kept in the card, so a refetch of the list keeps them. A player is being
 *  edited while it has an entry. */
export type NameDrafts = Record<string, string>

type EditorProps = {
  row: GuildPlayerRow
  compareRows: GuildPlayerRow[]
  drafts: NameDrafts
  setDrafts: (update: (drafts: NameDrafts) => NameDrafts) => void
  onSave: (name: string) => Promise<void>
}

function useNameEditor({
  row,
  compareRows,
  drafts,
  setDrafts,
  onSave,
}: EditorProps) {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const draft = drafts[row.playerId]
  const editing = draft !== undefined
  const tooLong = (draft ?? "").trim().length > GUILD_PLAYER_NAME_MAX

  const close = () =>
    setDrafts((current) => {
      const next = { ...current }
      delete next[row.playerId]
      return next
    })

  /** @returns whether it saved; on failure the typed name stays and the error shows. */
  const save = async (name: string) => {
    setSaving(true)
    setError(null)
    // No `finally`: React Compiler cannot lower it.
    let saved = false
    try {
      await onSave(name)
      close()
      saved = true
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : t("guild.players.name.saveError")
      )
    }
    setSaving(false)
    return saved
  }

  return {
    editing,
    draft: draft ?? "",
    saving,
    error: tooLong
      ? t("guild.players.name.tooLong", { max: GUILD_PLAYER_NAME_MAX })
      : error,
    tooLong,
    duplicate: editing && isDuplicateName(compareRows, row.playerId, draft),
    open: () =>
      setDrafts((current) => ({
        ...current,
        [row.playerId]: row.assignedName ?? "",
      })),
    change: (value: string) =>
      setDrafts((current) => ({ ...current, [row.playerId]: value })),
    close,
    save: () => save(draft ?? ""),
    clear: () => save(""),
  }
}

/** Desktop: Set name in the Actions column, edited in place there. */
export function GuildPlayerNameField(props: EditorProps) {
  const { t } = useTranslation()
  const editor = useNameEditor(props)
  const id = `guild-player-name-${props.row.playerId}`

  if (!editor.editing) {
    return (
      <Button
        data-testid="guild-player-edit-name"
        onClick={editor.open}
        size="sm"
        variant="outline"
      >
        {props.row.assignedName
          ? t("guild.players.actions.editName")
          : t("guild.players.actions.setName")}
      </Button>
    )
  }

  return (
    <form
      className="flex w-full min-w-48 flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!editor.tooLong) void editor.save()
      }}
    >
      <NameInput editor={editor} id={id} />
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={editor.saving || editor.tooLong}
          size="sm"
          type="submit"
        >
          {editor.saving ? <Spinner data-icon="inline-start" /> : null}
          {t("guild.players.name.save")}
        </Button>
        <Button
          disabled={editor.saving}
          onClick={editor.close}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("guild.players.name.cancel")}
        </Button>
        {props.row.assignedName ? (
          <Button
            disabled={editor.saving}
            onClick={() => void editor.clear()}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("guild.players.name.clear")}
          </Button>
        ) : null}
      </div>
    </form>
  )
}

/** Mobile: the name edited in a dialog, as an inline field with three buttons does not fit a card. */
export function GuildPlayerNameDialog({
  row,
  onClose,
  onSave,
  ...rest
}: Omit<EditorProps, "row" | "onSave"> & {
  row: GuildPlayerRow | null
  onClose: () => void
  onSave: (row: GuildPlayerRow, name: string) => Promise<void>
}) {
  if (!row) return null
  return (
    <NameDialogContent
      {...rest}
      onClose={onClose}
      onSave={(name) => onSave(row, name)}
      row={row}
    />
  )
}

function NameDialogContent(props: EditorProps & { onClose: () => void }) {
  const { t } = useTranslation()
  const editor = useNameEditor(props)
  const id = `guild-player-name-dialog-${props.row.playerId}`
  const finish = () => props.onClose()

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open && !editor.saving) finish()
      }}
      open
    >
      <DialogContent
        className="sm:max-w-md"
        data-testid="guild-player-name-dialog"
      >
        <DialogHeader>
          <DialogTitle>
            {t("guild.players.name.dialogTitle", {
              player: props.row.label ?? t("guild.players.unknownPlayer"),
            })}
          </DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!editor.tooLong)
              void editor.save().then((saved) => saved && finish())
          }}
        >
          <NameInput editor={editor} id={id} />
          <DialogFooter className="gap-2">
            {props.row.assignedName ? (
              <Button
                disabled={editor.saving}
                onClick={() =>
                  void editor.clear().then((saved) => saved && finish())
                }
                type="button"
                variant="ghost"
              >
                {t("guild.players.name.clear")}
              </Button>
            ) : null}
            <Button
              disabled={editor.saving}
              onClick={() => {
                editor.close()
                finish()
              }}
              type="button"
              variant="outline"
            >
              {t("guild.players.name.cancel")}
            </Button>
            <Button disabled={editor.saving || editor.tooLong} type="submit">
              {editor.saving ? <Spinner data-icon="inline-start" /> : null}
              {t("guild.players.name.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NameInput({
  editor,
  id,
}: {
  editor: ReturnType<typeof useNameEditor>
  id: string
}) {
  const { t } = useTranslation()
  return (
    <Field data-invalid={Boolean(editor.error)}>
      <FieldLabel className="sr-only" htmlFor={id}>
        {t("guild.players.name.label")}
      </FieldLabel>
      <FieldContent>
        <Input
          aria-invalid={Boolean(editor.error)}
          autoComplete="off"
          data-testid="guild-player-name-input"
          id={id}
          onChange={(event) => editor.change(event.target.value)}
          placeholder={t("guild.players.name.placeholder")}
          value={editor.draft}
        />
      </FieldContent>
      {editor.duplicate ? (
        <FieldDescription data-testid="guild-player-name-duplicate">
          {t("guild.players.name.duplicate")}
        </FieldDescription>
      ) : null}
      {editor.error ? <FieldError>{editor.error}</FieldError> : null}
    </Field>
  )
}
