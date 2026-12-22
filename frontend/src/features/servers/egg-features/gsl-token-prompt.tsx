import { useState } from "react"
import { toast } from "sonner"

import { FormField } from "@/base/components/fields"
import { failed } from "@/base/lib/queries"
import { Input } from "@/components/ui/input"
import { FeaturePrompt, type FeatureProps } from "@/features/servers/egg-features/feature-prompt"
import { useConsoleMatch } from "@/features/servers/egg-features/use-console-match"
import { useUpdateAndStartServer } from "@/lib/queries"

const patterns = ["(gsl token expired)", "(account not found)"]
const VARIABLE = "STEAM_ACC"

/** Egg feature "gsl_token": the Steam game server login token is invalid, enter a new one. */
export function GslTokenPrompt({ server, egg, subscribe, active, running, isAdmin }: FeatureProps) {
  const { open, dismiss } = useConsoleMatch(server.metadata.name, subscribe, patterns, running)
  const variable = egg.spec.variables?.find((v) => v.envVariable === VARIABLE)
  const editable = !!variable && (isAdmin || !!variable.userEditable)
  const [token, setToken] = useState("")
  const update = useUpdateAndStartServer(server.metadata.name, {
    onSuccess: () => {
      dismiss()
      setToken("")
      toast.success("GSL token updated", { description: "The server restarts." })
    },
    onError: failed("update the GSL token"),
  })
  const save = () =>
    update.mutate({
      // The panel merges the variables, so only the token is sent.
      changes: { environment: { [VARIABLE]: token.trim() } },
      signal: active ? "restart" : "start",
    })
  return (
    <FeaturePrompt
      open={open}
      onClose={dismiss}
      title="Invalid GSL token"
      description={
        <>
          Your GSL token seems invalid or expired.{" "}
          {editable ? "Enter a new one below, or leave it empty to remove it." : "Ask an administrator to update it."}
        </>
      }
      confirm={editable ? { label: "Update GSL token", pending: update.isPending, onConfirm: save } : undefined}
    >
      {editable && (
        <FormField
          id="gsl-token"
          label="GSL token"
          hint={
            <>
              Create one at{" "}
              <a href="https://steamcommunity.com/dev/managegameservers" target="_blank" rel="noreferrer">
                steamcommunity.com/dev/managegameservers
              </a>
              .
            </>
          }
        >
          {(control) => (
            <Input
              {...control}
              className="font-mono"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
            />
          )}
        </FormField>
      )}
    </FeaturePrompt>
  )
}
