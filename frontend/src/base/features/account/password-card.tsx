import { useState } from "react"
import { KeyRoundIcon } from "lucide-react"

import { PasswordField, SwitchField } from "@/base/components/fields"
import { NewPasswordFields } from "@/base/features/auth/new-password-fields"
import { usePasswordForm } from "@/base/hooks/use-password-form"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldError, FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"

/**
 * Change the own password; this signs the user out everywhere, including this browser. The API tokens are revoked,
 * too, unless the user keeps them (a routine change, not a leak).
 */
export function PasswordCard() {
  const [revokeTokens, setRevokeTokens] = useState(true)
  const { draft, set, errors, pending, ready, submit } = usePasswordForm(revokeTokens)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>Changing the password signs you out on all devices.</CardDescription>
      </CardHeader>
      <form onSubmit={submit} className="contents">
        <CardContent>
          <FieldGroup>
            <PasswordField
              id="pw-current"
              label="Current password"
              autoComplete="current-password"
              value={draft.current}
              onChange={(v) => set("current", v)}
              error={errors.current}
            />
            <NewPasswordFields draft={draft} set={set} error={errors.new} label="New password" />
            <SwitchField
              id="pw-revoke-tokens"
              label="Also revoke my API tokens"
              checked={revokeTokens}
              onChange={setRevokeTokens}
            />
            {errors.form && <FieldError>{errors.form}</FieldError>}
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" disabled={!ready}>
            {pending ? <Spinner /> : <KeyRoundIcon />}
            Change password
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
