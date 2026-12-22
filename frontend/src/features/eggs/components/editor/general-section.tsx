import { FormField, SwitchField, TextField } from "@/base/components/fields"
import { ListField, ListInput } from "@/base/components/list-input"
import { FieldGroup } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { SuggestionChip } from "@/features/eggs/components/editor/suggestion-chip"
import { errorsBelow, type SectionProps } from "@/features/eggs/lib/egg-draft"
import { supportedFeatures } from "@/features/servers/lib/egg-features"

/** Name, author, description, features, tags, hidden files and update URL. */
export function GeneralSection({ spec, onChange, errors }: SectionProps) {
  const source = spec.source
  const features = spec.features ?? []
  return (
    <FieldGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="egg-name"
          label="Name"
          placeholder="Paper"
          maxLength={191}
          value={spec.displayName}
          onChange={(displayName) => onChange({ displayName })}
          error={errors.displayName}
        />
        <TextField
          id="egg-author"
          label="Author"
          hint="An e-mail address. Pterodactyl and Pelican require it when importing."
          type="email"
          placeholder="you@example.com"
          value={spec.author ?? ""}
          onChange={(author) => onChange({ author })}
          error={errors.author}
        />
      </div>
      <FormField id="egg-description" label="Description" error={errors.description}>
        {(control) => (
          <Textarea
            {...control}
            rows={3}
            value={spec.description ?? ""}
            onChange={(e) => onChange({ description: e.target.value })}
          />
        )}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="egg-features"
          label="Features"
          hint="Console helpers that react to known output, like the EULA prompt."
        >
          {(control) => (
            <>
              <ListInput
                {...control}
                values={features}
                onChange={(v) => onChange({ features: v })}
                unique
                placeholder="eula"
              />
              <div className="flex flex-wrap gap-1 empty:hidden">
                {supportedFeatures
                  .filter((f) => !features.includes(f))
                  .map((f) => (
                    <SuggestionChip key={f} onClick={() => onChange({ features: [...features, f] })}>
                      + {f}
                    </SuggestionChip>
                  ))}
              </div>
            </>
          )}
        </FormField>
        <ListField
          id="egg-tags"
          label="Tags"
          hint="Grouping, kept in Pelican exports."
          values={spec.tags ?? []}
          onChange={(tags) => onChange({ tags })}
          unique
          placeholder="minecraft"
        />
      </div>
      <FormField
        id="egg-denylist"
        label="Hidden files"
        hint="File names or patterns the file manager hides from users (egg file_denylist)."
        error={errorsBelow(errors, "fileDenylist")}
      >
        {(control) => (
          <ListInput
            {...control}
            className="font-mono"
            values={spec.fileDenylist ?? []}
            onChange={(fileDenylist) => onChange({ fileDenylist })}
            unique
            placeholder="*.key"
          />
        )}
      </FormField>
      <TextField
        id="egg-update-url"
        label="Update URL"
        hint="Source of “Update from URL”. Empty: the egg is not updated."
        type="url"
        placeholder="https://raw.githubusercontent.com/…/egg.yaml"
        value={source?.updateUrl ?? ""}
        onChange={(updateUrl) =>
          onChange({ source: { ...source, updateUrl, autoUpdate: !!updateUrl && source?.autoUpdate } })
        }
        error={errorsBelow(errors, "source")}
      />
      <SwitchField
        id="egg-auto-update"
        label="Update automatically"
        checked={!!source?.autoUpdate && !!source.updateUrl}
        disabled={!source?.updateUrl}
        onChange={(autoUpdate) => onChange({ source: { ...source, autoUpdate } })}
      >
        Checked every hour. A newer file replaces changes made in the panel.
      </SwitchField>
    </FieldGroup>
  )
}
