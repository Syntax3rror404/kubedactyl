import { GaugeIcon } from "lucide-react"

import { TextField } from "@/base/components/fields"
import { SettingsCard } from "@/base/features/settings/settings-card"
import type { SettingsCardProps } from "@/base/features/settings/settings-draft"

/** The internet server of the node speedtest (settings page). */
export function SpeedtestServerCard({ draft, onChange, errors }: SettingsCardProps) {
  return (
    <SettingsCard icon={GaugeIcon} title="Speedtest" description="The nodes measure their internet against it.">
      <TextField
        id="speedtestServer"
        label="Server"
        hint="Needs the speedtest API of Cloudflare."
        value={draft.speedtestServer}
        onChange={(speedtestServer) => onChange({ speedtestServer })}
        placeholder="https://speed.cloudflare.com"
        error={errors.speedtestServer}
      />
    </SettingsCard>
  )
}
