import { toast } from "sonner"

import { CodeEditor } from "@/base/components/code-editor"
import { FormField, TextField } from "@/base/components/fields"
import { FieldGroup } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { CopyFromEgg } from "@/features/eggs/components/editor/copy-from-egg"
import type { SectionProps } from "@/features/eggs/lib/egg-draft"
import type { EggSpec } from "@/lib/types"

const entrypoints = ["bash", "ash", "/bin/bash", "sh"]

/** Installer image, entrypoint and the install script. */
export function InstallSection({ spec, onChange, errors, self }: SectionProps) {
  const install = spec.install ?? {}
  const set = (patch: Partial<NonNullable<EggSpec["install"]>>) => onChange({ install: { ...install, ...patch } })
  return (
    <FieldGroup>
      <div className="flex justify-end">
        <CopyFromEgg
          exclude={self}
          label="Copy script from…"
          onSelect={(egg) => {
            set({ ...egg.spec.install })
            toast.success(`Copied the install script of ${egg.spec.displayName}`)
          }}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
        <TextField
          id="egg-install-container"
          label="Script container"
          hint="Image the script runs in; the server files are mounted at /mnt/server."
          placeholder="ghcr.io/pelican-eggs/installers:debian"
          value={install.container ?? ""}
          onChange={(container) => set({ container })}
          error={errors["install.container"]}
        />
        <FormField
          id="egg-install-entry"
          label="Entrypoint"
          hint="Shell that runs the script."
          error={errors["install.entrypoint"]}
        >
          {(control) => (
            <>
              <Input
                {...control}
                className="font-mono"
                list="egg-entrypoints"
                value={install.entrypoint ?? ""}
                onChange={(e) => set({ entrypoint: e.target.value })}
                placeholder="bash"
              />
              <datalist id="egg-entrypoints">
                {entrypoints.map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>
            </>
          )}
        </FormField>
      </div>
      <FormField
        label="Script"
        hint="Egg variables are available as environment variables. Leave it empty to install nothing."
        error={errors["install.script"]}
      >
        <CodeEditor value={install.script ?? ""} onChange={(script) => set({ script })} language="sh" height="50vh" />
      </FormField>
    </FieldGroup>
  )
}
