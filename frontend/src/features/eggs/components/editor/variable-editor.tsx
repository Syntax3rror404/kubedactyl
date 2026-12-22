import { FormField, TextField } from "@/base/components/fields"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SuggestionChip } from "@/features/eggs/components/editor/suggestion-chip"
import { envFromName, type FieldErrors } from "@/features/eggs/lib/egg-draft"
import type { EggVariable } from "@/lib/types"

/** Rule suggestions (as in Pelican); arguments after ":" are completed by hand. */
const ruleSuggestions = [
  "required",
  "nullable",
  "string",
  "integer",
  "numeric",
  "boolean",
  "alpha_dash",
  "alpha_num",
  "url",
  "max:20",
  "min:1",
  "between:1024,65535",
  "in:true,false",
  "regex:/^…$/",
]

/** The fields of one egg variable (opened in the variables section). */
export function VariableEditor({
  index,
  variable: v,
  errors,
  onChange,
}: {
  index: number
  variable: EggVariable
  errors: FieldErrors
  onChange: (patch: Partial<EggVariable>) => void
}) {
  const p = `variables.${index}.`
  return (
    <div className="grid gap-4 border-t p-4 sm:grid-cols-2">
      <TextField
        id={`var-${index}-name`}
        label="Name"
        placeholder="Server Jar File"
        value={v.name}
        onChange={(name) => {
          // The environment variable follows the name until it is edited by hand.
          const follow = !v.envVariable || v.envVariable === envFromName(v.name)
          onChange({ name, ...(follow ? { envVariable: envFromName(name) } : {}) })
        }}
        error={errors[p + "name"]}
      />
      <FormField
        id={`var-${index}-env`}
        label="Environment variable"
        hint={`Used as {{${v.envVariable || "NAME"}}} in the startup command.`}
        error={errors[p + "envVariable"]}
      >
        {(control) => (
          <Input
            {...control}
            className="font-mono"
            value={v.envVariable}
            onChange={(e) => onChange({ envVariable: e.target.value })}
            placeholder="SERVER_JARFILE"
          />
        )}
      </FormField>
      <FormField id={`var-${index}-desc`} label="Description" className="sm:col-span-2">
        {(control) => (
          <Textarea
            {...control}
            rows={2}
            value={v.description ?? ""}
            onChange={(e) => onChange({ description: e.target.value })}
          />
        )}
      </FormField>
      <TextField
        id={`var-${index}-default`}
        label="Default value"
        value={v.defaultValue ?? ""}
        onChange={(defaultValue) => onChange({ defaultValue })}
        error={errors[p + "defaultValue"]}
      />
      <FormField label="Users can">
        <div className="flex h-9 items-center gap-5 text-sm">
          <div className="flex items-center gap-2">
            <Checkbox
              id={`var-${index}-view`}
              checked={!!v.userViewable}
              onCheckedChange={(c) => onChange({ userViewable: c, userEditable: c ? v.userEditable : false })}
            />
            <Label htmlFor={`var-${index}-view`}>view</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`var-${index}-edit`}
              checked={!!v.userEditable}
              onCheckedChange={(c) => onChange({ userEditable: c, userViewable: c ? true : v.userViewable })}
            />
            <Label htmlFor={`var-${index}-edit`}>edit</Label>
          </div>
        </div>
      </FormField>
      <FormField
        id={`var-${index}-rules`}
        label="Rules"
        hint="Laravel validation rules separated by |, checked when users change the value."
        error={errors[p + "rules"]}
        className="sm:col-span-2"
      >
        {(control) => (
          <>
            <Input
              {...control}
              className="font-mono"
              value={v.rules ?? ""}
              onChange={(e) => onChange({ rules: e.target.value })}
              placeholder="required|string|max:20"
            />
            <div className="flex flex-wrap gap-1">
              {ruleSuggestions.map((r) => (
                <SuggestionChip key={r} onClick={() => onChange({ rules: v.rules ? `${v.rules}|${r}` : r })}>
                  + {r}
                </SuggestionChip>
              ))}
            </div>
          </>
        )}
      </FormField>
    </div>
  )
}
