import { RocketIcon } from "lucide-react"

import { DetailList } from "@/base/components/detail-list"
import { FloatingIcon } from "@/components/common/floating-icon"
import { RainbowLine } from "@/components/common/rainbow-line"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { StartupPreview } from "@/features/servers/components/startup-preview"
import type { SettingsDraft } from "@/features/servers/lib/settings-draft"
import { formatCpuLimit, formatMiB } from "@/lib/format"

/** Sticky summary of the create wizard with the startup preview and the create button. */
export function CreateSummary({
  eggName,
  name,
  draft: { memory, cpu, disk, ports },
  startup,
  env,
  pending,
  onCreate,
}: {
  eggName: string
  name: string
  draft: Pick<SettingsDraft, "memory" | "cpu" | "disk" | "ports">
  startup: string
  env: Record<string, string>
  pending: boolean
  onCreate: () => void
}) {
  return (
    <Card className="overflow-hidden">
      <RainbowLine />
      <CardHeader>
        <CardTitle>Summary</CardTitle>
        <CardDescription>{eggName}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <DetailList
          rows={[
            ["Name", name],
            ["Memory", formatMiB(memory)],
            ["CPU", formatCpuLimit(cpu)],
            ["Disk", formatMiB(disk)],
            ["Ports", ports.join(", ") || <span className="text-destructive">required</span>],
          ]}
        />
        <Separator />
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-muted-foreground">Startup command</div>
          <StartupPreview startup={startup} env={env} memory={memory} port={ports[0]} />
        </div>
        <Button className="w-full" size="lg" disabled={!ports.length || pending} onClick={onCreate}>
          {pending ? (
            <Spinner />
          ) : (
            <FloatingIcon distance={5} angle={5} duration={4}>
              <RocketIcon />
            </FloatingIcon>
          )}
          Create server
        </Button>
        {!ports.length && <p className="text-center text-xs text-muted-foreground">Enter at least one port first.</p>}
      </CardContent>
    </Card>
  )
}
