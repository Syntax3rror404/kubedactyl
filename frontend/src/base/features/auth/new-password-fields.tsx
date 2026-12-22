import { PasswordField } from "@/base/components/fields"
import { MIN_PASSWORD_LENGTH, PASSWORD_RULE } from "@/base/lib/validation"

/** A new password and its confirmation (draft and set of the form); error is the server's message for the password. */
export function NewPasswordFields({
  draft: { password, confirm },
  set,
  error,
  autoFocus,
  label = "Password",
}: {
  draft: { password: string; confirm: string }
  set: (key: "password" | "confirm", value: string) => void
  error?: string
  autoFocus?: boolean
  label?: string
}) {
  const tooShort = password !== "" && password.length < MIN_PASSWORD_LENGTH
  const mismatch = confirm !== "" && confirm !== password
  return (
    <>
      <PasswordField
        id="password"
        label={label}
        autoComplete="new-password"
        autoFocus={autoFocus}
        value={password}
        onChange={(v) => set("password", v)}
        invalid={tooShort}
        error={error}
        hint={PASSWORD_RULE}
      />
      <PasswordField
        id="confirm"
        label="Confirm password"
        autoComplete="new-password"
        value={confirm}
        onChange={(v) => set("confirm", v)}
        error={mismatch ? "The passwords do not match." : undefined}
      />
    </>
  )
}
