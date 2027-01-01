import { memo, useRef } from "react"
import { CpuIcon, HardDriveIcon, MemoryStickIcon, UserIcon } from "lucide-react"
import { useInView } from "motion/react"
import { useNavigate } from "react-router"

import { CopyButton } from "@/base/components/copy-button"
import { GlowCard } from "@/base/components/glow-card"
import { UsageRow } from "@/base/components/usage-bar"
import { useAuth } from "@/base/hooks/use-auth"
import { formatBytes } from "@/base/lib/format"
import { EggIcon } from "@/components/common/egg-icon"
import { RemovingBadge, StatusBadge, SuspendedBadge } from "@/components/common/status-badge"
import { PowerControls } from "@/features/servers/components/power-controls"
import {
  activePhases,
  formatCpuPercent,
  formatMiB,
  isRemoving,
  phaseOf,
  serverAddress,
  serverEggName,
  serverName,
  serverOwner,
} from "@/lib/format"
import { useServerStats } from "@/lib/queries"
import type { Egg, GameServer } from "@/lib/types"

/** Dashboard card of a server with live usage and power buttons (glowing border on hover). */
export const ServerCard = memo(function ServerCard({
  server,
  egg,
  domain,
}: {
  server: GameServer
  egg?: Egg
  domain?: string
}) {
  const card = useRef<HTMLDivElement>(null)
  // Start loading a row before it scrolls into view. Farther cards do not poll.
  const nearby = useInView(card, { margin: "300px 0px" })
  const navigate = useNavigate()
  const phase = phaseOf(server)
  const active = activePhases.includes(phase)
  // Asked every 10 s (the panel keeps the values that long). CPU and memory only while the game runs; the disk falls
  // back to the last measured size.
  const stats = useServerStats(server.metadata.name, active && nearby, 10_000)
  const usage = active ? stats.data : undefined
  const disk = usage?.diskBytes ?? server.status?.diskUsedBytes
  const address = serverAddress(server, domain)
  const r = server.spec.resources
  const suspended = !!server.spec.suspended
  const { isAdmin } = useAuth()
  const eggName = serverEggName(server, egg)
  const open = () => navigate(`/servers/${server.metadata.name}`)

  return (
    <div
      ref={card}
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && open()}
      className="h-full cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <GlowCard>
        <div className="flex h-full flex-col gap-5 p-5">
          <div className="flex items-start gap-3">
            <EggIcon name={eggName} icon={egg?.spec.icon} />
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-semibold tracking-tight">{serverName(server)}</h3>
              <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                {eggName}
                {isAdmin && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[10px]">
                    <UserIcon className="size-3" />
                    {serverOwner(server) ?? "system"}
                  </span>
                )}
              </p>
            </div>
            {isRemoving(server) ? <RemovingBadge /> : suspended ? <SuspendedBadge /> : <StatusBadge phase={phase} />}
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-1.5 text-sm tabular-nums">
            <span className={address ? "" : "text-muted-foreground"}>{address ?? "Waiting for IP…"}</span>
            {address && <CopyButton value={address} label="Copy address" />}
          </div>

          <div className="grid gap-3 text-xs">
            <UsageRow
              icon={<CpuIcon />}
              label="CPU"
              detail={
                <>
                  <span className="text-foreground">{formatCpuPercent(usage?.cpuMillis)}</span> /{" "}
                  {r.cpuMillis ? formatCpuPercent(r.cpuMillis) : "∞"}
                </>
              }
              value={usage?.cpuMillis}
              max={r.cpuMillis || null}
            />
            <UsageRow
              icon={<MemoryStickIcon />}
              label="Memory"
              detail={
                <>
                  <span className="text-foreground">{formatBytes(usage?.memoryBytes)}</span> / {formatMiB(r.memoryMiB)}
                </>
              }
              value={usage?.memoryBytes}
              max={r.memoryMiB * 1024 * 1024}
            />
            <UsageRow
              icon={<HardDriveIcon />}
              label="Disk"
              detail={
                <>
                  <span className="text-foreground">{formatBytes(disk)}</span> / {formatMiB(r.diskMiB)}
                </>
              }
              value={disk}
              max={r.diskMiB * 1024 * 1024}
            />
          </div>

          <div className="mt-auto flex items-center justify-between border-t pt-4">
            <span className="truncate text-xs text-muted-foreground">
              {server.status?.message || server.spec.image.split("/").pop()}
            </span>
            {(!suspended || isAdmin) && <PowerControls server={server} size="sm" />}
          </div>
        </div>
      </GlowCard>
    </div>
  )
})
