import { Navigate, useNavigate } from "react-router"
import { KeyRoundIcon, LogOutIcon } from "lucide-react"

import { PasswordField } from "@/base/components/fields"
import { AuthShell } from "@/base/features/auth/auth-shell"
import { NewPasswordFields } from "@/base/features/auth/new-password-fields"
import { useAuth } from "@/base/hooks/use-auth"
import { usePasswordForm } from "@/base/hooks/use-password-form"
import { useLogout } from "@/base/lib/queries"
import { Button } from "@/components/ui/button"
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldError, FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"

/** /change-password: a user whose password an administrator set chooses an own one before anything else. */
export function ChangePasswordPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { draft, set, errors, pending, ready, submit } = usePasswordForm(false)
  const logout = useLogout({ onSettled: () => navigate("/login", { replace: true }) })

  if (!user.mustChangePassword) return <Navigate to="/" replace />

  return (
    <AuthShell title="New password">
      <CardHeader>
        <CardTitle>Choose your password</CardTitle>
        <CardDescription>
          Your administrator set a start password. Replace it with your own to continue.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit}>
          <FieldGroup>
            <PasswordField
              id="current"
              label="Start password"
              autoComplete="current-password"
              autoFocus
              value={draft.current}
              onChange={(v) => set("current", v)}
              error={errors.current}
            />
            <NewPasswordFields draft={draft} set={set} error={errors.new} label="New password" />
            {errors.form && <FieldError>{errors.form}</FieldError>}
            <Button type="submit" className="w-full" disabled={!ready}>
              {pending ? <Spinner /> : <KeyRoundIcon />}
              Save password
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => logout.mutate()}>
              <LogOutIcon />
              Sign out
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </AuthShell>
  )
}
