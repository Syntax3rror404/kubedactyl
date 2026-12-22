import { SelectField, type FieldProps } from "@/base/components/fields"
import { userName } from "@/base/lib/format"
import { useUsers } from "@/base/lib/queries"

/** Dropdown of the enabled users who can own a server (no subusers), with the namespace of the chosen one. */
export function OwnerField({
  value,
  exclude,
  ...field
}: FieldProps & {
  value: string
  onChange: (username: string) => void
  /** A user not to offer (e.g. the current owner). */
  exclude?: string
  placeholder?: string
}) {
  const users = useUsers().data ?? []
  const namespace = users.find((u) => u.username === value)?.namespace
  const owners = users
    .filter((u) => !u.disabled && !u.owner && u.username !== exclude)
    .map((u) => ({
      value: u.username,
      label: (
        <>
          {userName(u)} <span className="text-xs text-muted-foreground">{u.username}</span>
        </>
      ),
    }))
  return <SelectField {...field} items={owners} value={value} hint={namespace && `namespace ${namespace}`} />
}
