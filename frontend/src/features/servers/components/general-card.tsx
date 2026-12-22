import { NumberField, SwitchField, TextField } from "@/base/components/fields"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import type { SettingsCardProps } from "@/features/servers/lib/settings-draft"

/** Settings page: display name, crash restarts and (admins) the stop timeout. */
export function GeneralCard({ draft, onChange, errors, isAdmin }: SettingsCardProps & { isAdmin: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>General</CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <TextField
            id="display"
            label="Display name"
            value={draft.displayName}
            onChange={(displayName) => onChange({ displayName })}
            error={errors.displayName}
          />
          <SwitchField
            id="crash"
            label="Restart after a crash"
            checked={draft.crashRestart}
            onChange={(crashRestart) => onChange({ crashRestart })}
          >
            Not twice within 60 seconds.
          </SwitchField>
          {isAdmin && (
            <NumberField
              id="timeout"
              label="Stop timeout (seconds)"
              hint="After the stop command the process is killed when it is still running."
              value={draft.stopTimeout}
              onChange={(stopTimeout) => onChange({ stopTimeout })}
              error={errors.stopTimeoutSeconds}
            />
          )}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
