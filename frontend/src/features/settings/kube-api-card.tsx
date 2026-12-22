import { GaugeIcon } from "lucide-react"

import { SliderField } from "@/base/components/fields"
import { SettingsCard } from "@/base/features/settings/settings-card"
import type { SettingsCardProps } from "@/base/features/settings/settings-draft"
import { FieldGroup } from "@/components/ui/field"

/** How many requests per second the panel sends to the Kubernetes API, and one user to the panel. */
export function KubeApiCard({ draft, onChange, errors }: SettingsCardProps) {
  return (
    <SettingsCard icon={GaugeIcon} title="Kube API limit" description="Protects the Kubernetes API from overload.">
      <FieldGroup className="gap-6">
        <SliderField
          id="kube-api-qps"
          label="Requests per second"
          value={draft.kubeApiQps}
          min={5}
          max={1000}
          step={5}
          onChange={(kubeApiQps) => onChange({ kubeApiQps })}
          error={errors.kubeApiQps}
          hint="Default: 50"
        />
        <SliderField
          id="kube-api-user-qps"
          label="Per user"
          value={draft.kubeApiUserQps}
          min={1}
          max={200}
          step={1}
          onChange={(kubeApiUserQps) => onChange({ kubeApiUserQps })}
          error={errors.kubeApiUserQps}
          hint="So one user cannot slow down everybody else. Default: 10"
        />
      </FieldGroup>
    </SettingsCard>
  )
}
