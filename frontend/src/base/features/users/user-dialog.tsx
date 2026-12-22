import { toast } from "sonner"

import { roles } from "@/app/config"
import { createdUserNote, fixedRole, newUserHint } from "@/app/users"
import { CopyField } from "@/base/components/copy-button"
import { PasswordField, SelectField, SwitchField, TextField } from "@/base/components/fields"
import { DialogForm } from "@/base/components/form-dialog"
import { OidcBadge } from "@/base/components/role-badge"
import { UsernameField } from "@/base/components/username-field"
import { useDraft } from "@/base/hooks/use-draft"
import { roleLabel } from "@/base/lib/format"
import { failed, useCreateUser, useUpdateUser } from "@/base/lib/queries"
import type { UserView } from "@/base/lib/types"
import { fieldErrors, MIN_PASSWORD_LENGTH, PASSWORD_RULE } from "@/base/lib/validation"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"

/** Create a user (user = null) or edit an existing one. */
export function UserDialog({ open, user, onClose }: { open: boolean; user: UserView | null; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">{open && <UserForm user={user} onClose={onClose} />}</DialogContent>
    </Dialog>
  )
}

function UserForm({ user, onClose }: { user: UserView | null; onClose: () => void }) {
  const { draft, set } = useDraft({
    username: user?.username ?? "",
    displayName: user?.displayName ?? "",
    email: user?.email ?? "",
    role: user?.role ?? roles[0].value,
    password: "",
    // A password the administrator chose is a start password: by default the user replaces it.
    mustChangePassword: user?.mustChangePassword ?? true,
  })
  const onSuccess = (u: UserView) => {
    toast.success(user ? `${u.username} saved` : `${u.username} created`, {
      description: user ? undefined : createdUserNote(u),
    })
    onClose()
  }
  const create = useCreateUser({ onSuccess, onError: failed("create the user") })
  const update = useUpdateUser({ onSuccess, onError: failed("save the user") })
  const pending = create.isPending || update.isPending
  const errors = fieldErrors(create.error ?? update.error)
  const { username, password, displayName, email, role, mustChangePassword } = draft
  // The identity provider sets profile and role of a linked account (read only, marked with the OIDC badge); an
  // account without password gets none.
  const oidc = user?.oidc
  const fixed = user && fixedRole(user)
  const tooShort = password !== "" && password.length < MIN_PASSWORD_LENGTH
  const submit = () => {
    if (user) {
      const changes = { displayName, email, role, mustChangePassword, ...(password ? { password } : {}) }
      update.mutate({ name: user.username, changes })
    } else {
      create.mutate({ username, password, displayName, email, role, mustChangePassword })
    }
  }

  return (
    <DialogForm
      title={user ? `Edit ${user.username}` : "New user"}
      description={user ? editHint(user) : newUserHint}
      submit={user ? "Save" : "Create user"}
      pending={pending}
      disabled={tooShort || (!user && (!username || !password))}
      onSubmit={submit}
      onClose={onClose}
    >
      {oidc && (
        <Field>
          <FieldLabel>Identity provider user ID</FieldLabel>
          <CopyField value={oidc.subject} label="Copy user ID" />
          <FieldDescription className="break-all">{oidc.issuer}</FieldDescription>
        </Field>
      )}
      {!user && (
        <UsernameField
          id="u-name"
          value={username}
          onChange={(v) => set("username", v)}
          error={errors.username}
          placeholder="alice"
          autoFocus
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="u-display"
          label={<>Display name {oidc && <OidcBadge />}</>}
          value={displayName}
          readOnly={!!oidc}
          onChange={(v) => set("displayName", v)}
        />
        {oidc || fixed ? (
          <TextField id="u-role" label={<>Role {oidc && <OidcBadge />}</>} readOnly value={fixed ?? roleLabel(role)} />
        ) : (
          <SelectField id="u-role" label="Role" items={roles} value={role} onChange={(v) => set("role", v)} />
        )}
      </div>
      <TextField
        id="u-email"
        label={<>Email {oidc && <OidcBadge />}</>}
        type="email"
        value={email}
        readOnly={!!oidc}
        onChange={(v) => set("email", v)}
      />
      {(!user || user.hasPassword) && (
        <>
          <PasswordField
            id="u-password"
            label={user ? "New password" : "Password"}
            autoComplete="new-password"
            value={password}
            onChange={(v) => set("password", v)}
            invalid={tooShort}
            error={errors.password}
            hint={PASSWORD_RULE}
          />
          <SwitchField
            id="u-must-change"
            label="Must choose a new password after signing in"
            checked={mustChangePassword}
            onChange={(v) => set("mustChangePassword", v)}
          />
        </>
      )}
    </DialogForm>
  )
}

/** What the dialog says about the password of an existing account. */
const editHint = (user: UserView) =>
  user.hasPassword
    ? "Leave the password empty to keep it. A new password signs the user out everywhere and revokes their API tokens."
    : "Signs in through the identity provider."
