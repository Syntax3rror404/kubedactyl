import { toast } from "sonner"

import { FormField, SwitchField } from "@/base/components/fields"
import { ListInput } from "@/base/components/list-input"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { ConfigFilesEditor } from "@/features/eggs/components/editor/config-files-editor"
import { CopyFromEgg } from "@/features/eggs/components/editor/copy-from-egg"
import { errorsBelow, type SectionProps } from "@/features/eggs/lib/egg-draft"

/** Startup detection, ANSI stripping and config files. */
export function ProcessSection({ spec, onChange, errors, self }: SectionProps) {
  return (
    <FieldGroup>
      <div className="flex justify-end">
        <CopyFromEgg
          exclude={self}
          label="Copy settings from…"
          onSelect={(egg) => {
            onChange(
              {
                startupDone: [...(egg.spec.startupDone ?? [])],
                stripAnsi: !!egg.spec.stripAnsi,
                configFiles: structuredClone(egg.spec.configFiles ?? []),
              },
              true,
            )
            toast.success(`Copied startup detection and config files from ${egg.spec.displayName}`)
          }}
        />
      </div>
      <FormField
        id="egg-done"
        label="Running when the console shows"
        hint="Output that marks the server as running (“regex:” for a regular expression). Empty: running once the container runs."
        error={errorsBelow(errors, "startupDone")}
      >
        {(control) => (
          <ListInput
            {...control}
            className="font-mono"
            values={spec.startupDone ?? []}
            onChange={(startupDone) => onChange({ startupDone })}
            unique
            separator=""
            placeholder=")! For help, type "
          />
        )}
      </FormField>
      <SwitchField
        id="egg-strip-ansi"
        label="Strip colors before matching"
        checked={!!spec.stripAnsi}
        onChange={(stripAnsi) => onChange({ stripAnsi })}
      >
        Removes ANSI color codes from the output before looking for the texts above.
      </SwitchField>
      <Field>
        <FieldLabel>Config files</FieldLabel>
        <FieldDescription>
          Values written into files before every start, e.g. the port. Placeholders: {"{{server.build.default.port}}"},{" "}
          {"{{server.build.memory}}"}, {"{{server.build.env.VARIABLE}}"}, {"{{env.VARIABLE}}"}.
        </FieldDescription>
        <ConfigFilesEditor
          files={spec.configFiles ?? []}
          onChange={(configFiles, reindexed) => onChange({ configFiles }, reindexed)}
          errors={errors}
        />
      </Field>
    </FieldGroup>
  )
}
