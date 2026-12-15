import { GaugeIcon } from "lucide-react"

import { SettingsCard, SettingsField } from "@/base/features/settings/settings-card"
import type { SettingsCardProps } from "@/base/features/settings/settings-draft"
import { Input } from "@/components/ui/input"

/** The internet server of the node speed test (settings page). */
export function SpeedtestServerCard({ draft, onChange, errors }: SettingsCardProps) {
  return (
    <SettingsCard icon={GaugeIcon} title="Speed test" description="The nodes measure their internet against it.">
      <SettingsField
        id="speedtestServer"
        label="Server"
        hint="Needs the speed test API of Cloudflare."
        error={errors.speedtestServer}
      >
        {(control) => (
          <Input
            {...control}
            value={draft.speedtestServer}
            onChange={(e) => onChange({ speedtestServer: e.target.value })}
            placeholder="https://speed.cloudflare.com"
          />
        )}
      </SettingsField>
    </SettingsCard>
  )
}
