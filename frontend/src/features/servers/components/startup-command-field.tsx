import { SelectInput } from "@/base/components/fields"
import { Textarea } from "@/components/ui/textarea"
import { pickedCommand, type StartupChoice } from "@/features/servers/lib/startup"
import type { EggSpec } from "@/lib/types"

/**
 * The startup command of a server: one of the egg's commands or, for admins, a custom one; the command shows
 * below and can be edited only when custom. A custom command set by an admin is read-only for users.
 */
export function StartupCommandField({
  egg,
  value,
  onChange,
  isAdmin,
}: {
  egg?: EggSpec
  value: StartupChoice
  onChange: (value: StartupChoice) => void
  isAdmin: boolean
}) {
  const picked = pickedCommand(egg, value)
  const custom = value.startup !== ""
  const commands = [
    ...(egg?.startupCommands ?? []).map((c) => ({ value: c.name, label: c.name })),
    ...(isAdmin || custom ? [{ value: "custom", label: "Custom startup" }] : []),
  ]
  return (
    <div className="space-y-3">
      <SelectInput
        aria-label="Startup command"
        items={commands}
        value={custom ? "custom" : (picked?.name ?? null)}
        onChange={(name) =>
          onChange(
            name === "custom"
              ? { ...value, startup: value.startup || picked?.command || "" }
              : { startup: "", startupName: name },
          )
        }
        disabled={!isAdmin && custom}
      />
      <Textarea
        aria-label="Command"
        value={custom ? value.startup : (picked?.command ?? "")}
        onChange={(e) => onChange({ ...value, startup: e.target.value })}
        readOnly={!isAdmin || !custom}
        className="min-h-20 font-mono text-sm"
      />
    </div>
  )
}
