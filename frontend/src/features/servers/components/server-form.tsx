import { useNavigate } from "react-router"
import { toast } from "sonner"

import { FormField, SelectField, SwitchField, TextField } from "@/base/components/fields"
import { useDraft } from "@/base/hooks/use-draft"
import { failed, useSettings } from "@/base/lib/queries"
import { fieldErrors } from "@/base/lib/validation"
import { FieldGroup } from "@/components/ui/field"
import { EggOption } from "@/features/eggs/components/egg-option"
import { CreateSummary } from "@/features/servers/components/create-summary"
import { FormSection } from "@/features/servers/components/form-section"
import { OwnerField } from "@/features/servers/components/owner-field"
import { NetworkFields, PlacementField } from "@/features/servers/components/placement-fields"
import { ResourceSliders } from "@/features/servers/components/resource-sliders"
import { StartupCommandField } from "@/features/servers/components/startup-command-field"
import { VariableField } from "@/features/servers/components/variable-field"
import type { SharedServerFields } from "@/features/servers/hooks/use-shared-server-fields"
import { NO_LOAD_BALANCER, poolRequest } from "@/features/servers/lib/settings-draft"
import { defaultEnvironment, imageOptions, startupCommandOf } from "@/features/servers/lib/startup"
import { useCreateServer } from "@/lib/queries"
import type { Egg } from "@/lib/types"

/** The create form for one egg: image, startup command, variables, resources, ports, placement and owner. */
export function ServerForm({
  egg,
  eggs,
  onSelectEgg,
  shared,
}: {
  egg: Egg
  eggs: Egg[]
  onSelectEgg: (name: string) => void
  shared: SharedServerFields
}) {
  const settings = useSettings().data
  const navigate = useNavigate()
  const f = shared.draft
  // Egg specific fields; the parent mounts a new form for every egg.
  const own = useDraft({
    image: egg.spec.dockerImages[0]?.image ?? "",
    startup: "",
    startupName: "",
    env: defaultEnvironment(egg.spec),
  })
  const { image, startup, startupName, env } = own.draft
  const displayName = f.name.trim() || egg.spec.displayName
  const storageClass = f.storageClass || settings?.defaultStorageClass || ""
  const pool = f.pool || settings?.defaultLoadBalancerPool || ""
  const domain = settings?.externalDomain && f.ports.length > 0 && `${settings.externalDomain}:${f.ports[0]}`
  const clusterOnly = pool === NO_LOAD_BALANCER

  const create = useCreateServer({
    onSuccess: (gs) => {
      toast.success(`Server “${gs.spec.displayName}” created`, { description: "The install script is running now." })
      navigate(`/servers/${gs.metadata.name}`)
    },
    onError: failed("create the server"),
  })
  const errors = fieldErrors(create.error)

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <FormSection step={1} title="Egg" description="The template that defines image, install script and variables.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {eggs.map((e) => (
              <EggOption
                key={e.metadata.uid}
                egg={e}
                selected={e.metadata.name === egg.metadata.name}
                onSelect={() => onSelectEgg(e.metadata.name)}
              />
            ))}
          </div>
        </FormSection>

        <FormSection step={2} title="General">
          <FieldGroup className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField
              id="name"
              label="Server name"
              placeholder={egg.spec.displayName}
              value={f.name}
              onChange={(v) => shared.set("name", v)}
              error={errors.displayName}
            />
            <SelectField
              id="image"
              label="Docker image"
              hint={image}
              items={imageOptions(egg.spec.dockerImages)}
              value={image}
              onChange={(v) => own.set("image", v)}
              error={errors.image}
            />
            <OwnerField
              id="owner"
              label="Owner"
              value={f.owner}
              onChange={(v) => shared.set("owner", v)}
              error={errors.owner}
            />
            <SwitchField
              id="start"
              label="Start the server when the installation has finished"
              checked={f.start}
              onChange={(v) => shared.set("start", v)}
              className="self-center"
            />
            <FormField label="Startup command" className="sm:col-span-2">
              <StartupCommandField egg={egg.spec} value={{ startup, startupName }} onChange={own.patch} isAdmin />
            </FormField>
          </FieldGroup>
        </FormSection>

        <FormSection step={3} title="Resources" description="Memory is exposed as SERVER_MEMORY.">
          <ResourceSliders
            draft={f}
            onChange={shared.patch}
            errors={errors}
            diskHint={`Volume of storage class ${storageClass || "…"}, can be grown later`}
          />
          <PlacementField
            id="storage"
            label="Storage class"
            hint="Admins can migrate it later."
            value={storageClass}
            options={settings?.storageClasses}
            defaultName={settings?.defaultStorageClass}
            onChange={(v) => shared.set("storageClass", v)}
            error={errors.storageClass}
            className="mt-6 sm:max-w-xs"
          />
        </FormSection>

        <FormSection
          step={4}
          title="Network"
          description={
            clusterOnly
              ? "Every port is published as TCP and UDP inside the cluster only."
              : `Every port is published as TCP and UDP on a load balancer IP of the selected pool.${domain ? ` Users connect via ${domain}.` : ""}`
          }
        >
          <FieldGroup className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <NetworkFields draft={{ ...f, pool }} onChange={shared.patch} errors={errors} />
          </FieldGroup>
        </FormSection>

        {(egg.spec.variables?.length ?? 0) > 0 && (
          <FormSection step={5} title="Variables" description="Validated against the rules of the egg.">
            <FieldGroup className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {egg.spec.variables!.map((v) => (
                <VariableField
                  key={v.envVariable}
                  variable={v}
                  value={env[v.envVariable] ?? ""}
                  error={errors[v.envVariable]}
                  onChange={(val) => own.set("env", { ...env, [v.envVariable]: val })}
                />
              ))}
            </FieldGroup>
          </FormSection>
        )}
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <CreateSummary
          eggName={egg.spec.displayName}
          name={displayName}
          draft={f}
          startup={startupCommandOf(egg.spec, own.draft)}
          env={env}
          pending={create.isPending}
          onCreate={() =>
            create.mutate({
              displayName,
              egg: egg.metadata.name,
              image,
              startup: startup || undefined,
              startupName: startupName || undefined,
              environment: env,
              memoryMiB: f.memory,
              cpuMillis: f.cpu,
              diskMiB: f.disk,
              ports: f.ports,
              storageClass: storageClass || undefined,
              ...(pool && poolRequest(pool)),
              loadBalancerIP: (!clusterOnly && f.lbIP.trim()) || undefined,
              externalTrafficPolicy: f.trafficPolicy,
              ipv6: f.ipv6 || undefined,
              owner: f.owner,
              startOnCompletion: f.start,
            })
          }
        />
      </div>
    </div>
  )
}
