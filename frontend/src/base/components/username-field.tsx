import { TextField } from "@/base/components/fields"
import { USERNAME_RULE } from "@/base/lib/validation"
import { FieldDescription, FieldError } from "@/components/ui/field"

/**
 * The username of a new account: typed in lowercase (the only case usernames have), with the server's error or a
 * hint below. hint={null} leaves both out, for a field in a row whose UsernameHint goes below the whole row.
 *
 * Usage:
 *   <UsernameField value={draft.username} onChange={(v) => set("username", v)} error={errors.username} />
 *   <UsernameField id="i-name" value={…} onChange={…} error={…} hint={null} />  … row …  <UsernameHint error={…} />
 */
export function UsernameField({
  id = "username",
  value,
  onChange,
  error,
  hint = USERNAME_RULE,
  readOnly,
  autoFocus,
  placeholder,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string | null
  readOnly?: boolean
  autoFocus?: boolean
  placeholder?: string
}) {
  return (
    <TextField
      id={id}
      label="Username"
      autoComplete="username"
      autoFocus={autoFocus}
      readOnly={readOnly}
      value={value}
      onChange={(v) => onChange(v.toLowerCase())}
      placeholder={placeholder}
      invalid={!!error}
      error={hint === null ? undefined : error}
      hint={hint}
    />
  )
}

/** The server's error for the username, or a hint (by default the rule for usernames). */
export function UsernameHint({ error, hint = USERNAME_RULE }: { error?: string; hint?: string }) {
  return error ? <FieldError>{error}</FieldError> : <FieldDescription>{hint}</FieldDescription>
}
