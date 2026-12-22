import { FormField, SelectInput } from "@/base/components/fields"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import type { EggVariable } from "@/lib/types"

/** Splits Laravel rules like the backend does (regex patterns may contain "|"). */
function rules(v: EggVariable): string[] {
  const out: string[] = []
  const parts = (v.rules ?? "").split("|")
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i]
    if (p.startsWith("regex:")) {
      while (i + 1 < parts.length && !/^regex:(.).*\1[a-z]*$/.test(p)) p += "|" + parts[++i]
    }
    if (p.trim()) out.push(p.trim())
  }
  return out
}

/** Input for one egg variable (text, boolean or select, derived from its rules) with inline validation. */
export function VariableField({
  variable,
  value,
  onChange,
  error,
  disabled,
}: {
  variable: EggVariable
  value: string
  onChange: (v: string) => void
  error?: string
  disabled?: boolean
}) {
  const r = rules(variable)
  const inRule = r.find((x) => x.startsWith("in:"))
  const isBool = r.includes("boolean") || r.includes("bool")
  const required = r.includes("required")

  return (
    <FormField
      id={`var-${variable.envVariable}`}
      label={
        <span>
          {variable.name}
          {required && <span className="text-destructive"> *</span>}
        </span>
      }
      aside={
        <code className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
          {variable.envVariable}
        </code>
      }
      hint={variable.description && <span className="line-clamp-3 whitespace-pre-line">{variable.description}</span>}
      error={error}
    >
      {(control) =>
        inRule ? (
          <SelectInput
            {...control}
            items={inRule
              .slice(3)
              .split(",")
              .map((o) => ({ value: o, label: o }))}
            value={value}
            onChange={onChange}
            placeholder="Select…"
            disabled={disabled}
          />
        ) : isBool ? (
          <div className="flex h-9 items-center gap-3">
            <Switch
              {...control}
              checked={value === "1" || value.toLowerCase() === "true"}
              disabled={disabled}
              onCheckedChange={(on) => onChange(boolText(variable, value, on))}
            />
            <span className="text-xs text-muted-foreground">{value || "-"}</span>
          </div>
        ) : (
          <Input
            {...control}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            placeholder={variable.defaultValue || (required ? "required" : "optional")}
            className="text-sm"
          />
        )
      }
    </FormField>
  )
}

/** How the variable writes on and off: "true"/"false" when its value or default does, else "1"/"0". */
function boolText(variable: EggVariable, value: string, on: boolean) {
  const words = [value, variable.defaultValue ?? ""].some((v) => /^(true|false)$/i.test(v))
  return words ? String(on) : on ? "1" : "0"
}
