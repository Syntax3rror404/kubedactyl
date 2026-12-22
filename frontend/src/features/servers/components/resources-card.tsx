import { DetailList } from "@/base/components/detail-list"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ResourceSliders } from "@/features/servers/components/resource-sliders"
import type { SettingsCardProps } from "@/features/servers/lib/settings-draft"
import { formatCpuLimit, formatMiB, serverAddresses } from "@/lib/format"
import type { GameServer } from "@/lib/types"

/** Settings page: memory, CPU and disk sliders (administrators). */
export function ResourcesCard({ server, draft, onChange, errors }: SettingsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resources</CardTitle>
        <CardDescription>
          Disk can only grow (online volume expansion). Storage class{" "}
          <span className="font-medium">{server.spec.storageClass ?? "default"}</span>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResourceSliders draft={draft} onChange={onChange} errors={errors} minDisk={server.spec.resources.diskMiB} />
      </CardContent>
    </Card>
  )
}

/** Settings page: the resources read-only, for users (only administrators change them). */
export function ResourceSummary({ server, domain }: { server: GameServer; domain?: string }) {
  const r = server.spec.resources
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resources</CardTitle>
        <CardDescription>Assigned by your administrator.</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailList
          rows={[
            ["Memory", formatMiB(r.memoryMiB)],
            ["CPU", formatCpuLimit(r.cpuMillis)],
            ["Disk", formatMiB(r.diskMiB)],
            ["Storage class", server.spec.storageClass ?? "default"],
            ["Ports", server.spec.ports.join(", ")],
            ["Address", serverAddresses(server, domain).join(", ") || "pending"],
          ]}
        />
      </CardContent>
    </Card>
  )
}
