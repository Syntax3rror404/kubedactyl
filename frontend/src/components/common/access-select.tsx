import { SelectInput } from "@/base/components/fields"
import type { ShareAccess } from "@/lib/types"

/** What a subuser may do on a server; "none" is no share. */
export type AccessChoice = ShareAccess | "none"

const choices: { value: AccessChoice; label: string }[] = [
  { value: "none", label: "No access" },
  { value: "view", label: "View" },
  { value: "control", label: "Control" },
]

/** Picks the access of a subuser to a server: none, view (console output) or control (also start, stop, commands). */
export function AccessSelect({
  value,
  onChange,
  label,
}: {
  value: AccessChoice
  onChange: (value: AccessChoice) => void
  label: string
}) {
  return <SelectInput items={choices} value={value} onChange={onChange} className="w-32" aria-label={label} />
}
