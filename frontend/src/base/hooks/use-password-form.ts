import { useNavigate } from "react-router"
import { toast } from "sonner"

import { useDraft } from "@/base/hooks/use-draft"
import { useUpdatePassword } from "@/base/lib/queries"
import { fieldErrors, newPasswordReady } from "@/base/lib/validation"

/**
 * The form with which a user changes the own password (account page, start password). It ends every session, so the
 * sign-in page follows; `revokeTokens` ends the API tokens, too.
 */
export function usePasswordForm(revokeTokens: boolean) {
  const navigate = useNavigate()
  const { draft, set } = useDraft({ current: "", password: "", confirm: "" })
  const change = useUpdatePassword({
    onSuccess: () => {
      toast.success("Password changed", { description: "Sign in with your new password." })
      navigate("/login", { replace: true })
    },
  })
  return {
    draft,
    set,
    errors: fieldErrors(change.error),
    pending: change.isPending,
    ready: !change.isPending && draft.current !== "" && newPasswordReady(draft),
    submit: (e: React.FormEvent) => {
      e.preventDefault()
      change.mutate({ current: draft.current, next: draft.password, revokeTokens })
    },
  }
}
