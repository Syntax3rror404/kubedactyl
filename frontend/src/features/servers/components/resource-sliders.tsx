import { CpuIcon, HardDriveIcon, MemoryStickIcon } from "lucide-react"

import { SliderField } from "@/base/components/fields"
import type { SettingsDraft } from "@/features/servers/lib/settings-draft"
import { formatCpuLimit, formatMiB } from "@/lib/format"

type ResourcesDraft = Pick<SettingsDraft, "memory" | "cpu" | "disk">

const icon = "size-4 text-muted-foreground"

/** Memory, CPU and disk sliders shared by the create form and the settings page. */
export function ResourceSliders({
  draft,
  onChange,
  errors,
  minDisk = 0,
  diskHint,
}: {
  draft: ResourcesDraft
  onChange: (patch: Partial<ResourcesDraft>) => void
  errors: Record<string, string>
  minDisk?: number
  diskHint?: string
}) {
  return (
    <div className="grid gap-6">
      <SliderField
        id="memory"
        label={
          <>
            <MemoryStickIcon className={icon} />
            Memory
          </>
        }
        min={512}
        max={32768}
        step={256}
        format={formatMiB}
        value={draft.memory}
        onChange={(memory) => onChange({ memory })}
        error={errors.memoryMiB}
      />
      <SliderField
        id="cpu"
        label={
          <>
            <CpuIcon className={icon} />
            CPU
          </>
        }
        min={0}
        max={16000}
        step={250}
        format={(v) => (v ? formatCpuLimit(v) : "Unlimited (1 core reserved)")}
        value={draft.cpu}
        onChange={(cpu) => onChange({ cpu })}
        error={errors.cpuMillis}
      />
      <SliderField
        id="disk"
        label={
          <>
            <HardDriveIcon className={icon} />
            Disk
          </>
        }
        hint={diskHint}
        min={1024}
        max={204800}
        step={1024}
        format={formatMiB}
        value={draft.disk}
        onChange={(disk) => onChange({ disk: Math.max(disk, minDisk) })}
        error={errors.diskMiB}
      />
    </div>
  )
}
