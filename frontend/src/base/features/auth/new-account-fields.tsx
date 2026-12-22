import { TextField } from "@/base/components/fields"
import { UsernameField, UsernameHint } from "@/base/components/username-field"
import { USERNAME_RULE } from "@/base/lib/validation"

/**
 * Username and display name of a new account (invite and first setup; draft and set of the form); error is the
 * server's message for the username, a fixed username was chosen by the administrator who sent the invite.
 */
export function NewAccountFields({
  draft,
  set,
  error,
  fixedUsername,
  autoFocus,
  displayPlaceholder = "optional",
}: {
  draft: { username: string; displayName: string }
  set: (key: "username" | "displayName", value: string) => void
  error?: string
  fixedUsername?: boolean
  /** Focuses the username, or the display name when the username is fixed. */
  autoFocus?: boolean
  displayPlaceholder?: string
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <UsernameField
          value={draft.username}
          onChange={(v) => set("username", v)}
          error={error}
          hint={null}
          readOnly={fixedUsername}
          autoFocus={autoFocus && !fixedUsername}
        />
        <TextField
          id="display"
          label="Display name"
          autoFocus={autoFocus && fixedUsername}
          value={draft.displayName}
          onChange={(v) => set("displayName", v)}
          placeholder={displayPlaceholder}
        />
      </div>
      <UsernameHint
        error={error}
        hint={fixedUsername ? "Your administrator chose the username." : `${USERNAME_RULE} It cannot be changed later.`}
      />
    </>
  )
}
