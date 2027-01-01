import { useMemo, useState } from "react"
import {
  EggIcon as EggLucide,
  HardDriveIcon,
  MemoryStickIcon,
  PlusIcon,
  ServerIcon,
  UploadIcon,
  ZapIcon,
} from "lucide-react"
import { Link } from "react-router"

import { MetricTile, MetricTiles } from "@/base/components/metric-tile"
import { CardGrid, EmptyState, QueryState, SkeletonGrid } from "@/base/components/query-state"
import { SearchInput } from "@/base/components/search-input"
import { useAuth } from "@/base/hooks/use-auth"
import { PageHeader } from "@/base/layout/page-header"
import { userName } from "@/base/lib/format"
import { useSettings } from "@/base/lib/queries"
import { Button, buttonVariants } from "@/components/ui/button"
import { ServerCard } from "@/features/dashboard/server-card"
import { filterServers, isActive, type ServerFilterState, type StatusFilter } from "@/features/dashboard/server-filter"
import { formatMiB } from "@/lib/format"
import { useClusterInfo, useEggs, useServers } from "@/lib/queries"

/** /: the servers the user may see as cards with live usage; search and status filter from 7 servers on. */
export function DashboardPage() {
  const servers = useServers()
  const eggs = useEggs()
  const domain = useSettings().data?.externalDomain
  const { isAdmin, user } = useAuth()
  const cluster = useClusterInfo(isAdmin)
  const list = servers.data ?? []
  const running = list.filter(isActive).length
  const eggByName = useMemo(() => new Map(eggs.data?.map((e) => [e.metadata.name, e])), [eggs.data])
  const total = (key: "memoryMiB" | "diskMiB") => formatMiB(list.reduce((sum, s) => sum + s.spec.resources[key], 0))
  // The tiles show placeholders until the list is there.
  const tile = (value: () => string) => (servers.isLoading ? null : value())
  // Search and status filter appear once there are more servers than fit on one screen.
  const [filter, setFilter] = useState<ServerFilterState>({ query: "", status: "all" })
  const showFilter = list.length > 6
  const shown = showFilter ? filterServers(list, eggByName, filter) : list

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? "Game servers" : `Welcome, ${userName(user)}`}
        description={isAdmin ? "Everything running on your cluster, live." : "Your game servers, live."}
        actions={
          isAdmin && (
            <>
              <Link to="/eggs" className={buttonVariants({ variant: "outline" })}>
                <UploadIcon />
                Import egg
              </Link>
              <Link to="/servers/new" className={buttonVariants()}>
                <PlusIcon />
                New server
              </Link>
            </>
          )
        }
      />

      <MetricTiles>
        <MetricTile icon={<ServerIcon />} label="Servers" value={tile(() => String(list.length))} />
        <MetricTile icon={<ZapIcon />} label="Running" value={tile(() => `${running} / ${list.length}`)} accent />
        <MetricTile icon={<MemoryStickIcon />} label="Memory allocated" value={tile(() => total("memoryMiB"))} />
        {isAdmin ? (
          <MetricTile
            icon={<EggLucide />}
            label="Eggs"
            value={eggs.isLoading ? null : String(eggs.data?.length ?? 0)}
            hint={cluster.data?.version ? `k8s ${cluster.data.version}` : undefined}
          />
        ) : (
          <MetricTile icon={<HardDriveIcon />} label="Disk allocated" value={tile(() => total("diskMiB"))} />
        )}
      </MetricTiles>

      <QueryState
        query={servers}
        skeleton={<SkeletonGrid className="h-60" />}
        empty={<EmptyServers hasEggs={(eggs.data?.length ?? 0) > 0} isAdmin={isAdmin} />}
      >
        {() => (
          <div className="space-y-4">
            {showFilter && (
              <ServerFilter
                value={filter}
                onChange={setFilter}
                counts={{ all: list.length, running, stopped: list.length - running }}
              />
            )}
            {shown.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No server matches the filter.</p>
            ) : (
              <CardGrid>
                {shown.map((gs) => (
                  <ServerCard key={gs.metadata.uid} server={gs} egg={eggByName.get(gs.spec.eggRef)} domain={domain} />
                ))}
              </CardGrid>
            )}
          </div>
        )}
      </QueryState>
    </div>
  )
}

function EmptyServers({ hasEggs, isAdmin }: { hasEggs: boolean; isAdmin: boolean }) {
  if (!isAdmin) {
    return (
      <EmptyState
        icon={<ServerIcon />}
        title="No game servers yet"
        description="Your administrator has not assigned a server to you yet."
      />
    )
  }
  return (
    <EmptyState
      icon={<ServerIcon />}
      title="No game servers yet"
      description={
        hasEggs
          ? "Pick an egg and launch your first server in under a minute."
          : "Import a Pterodactyl or Pelican egg first, then create a server from it."
      }
    >
      <Link to={hasEggs ? "/servers/new" : "/eggs"} className={buttonVariants()}>
        {hasEggs ? <PlusIcon /> : <UploadIcon />}
        {hasEggs ? "Create server" : "Import an egg"}
      </Link>
    </EmptyState>
  )
}

const options: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "running", label: "Running" },
  { key: "stopped", label: "Stopped" },
]

/** Search field and status buttons above the server grid. */
function ServerFilter({
  value,
  onChange,
  counts,
}: {
  value: ServerFilterState
  onChange: (v: ServerFilterState) => void
  counts: Record<StatusFilter, number>
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <SearchInput
        value={value.query}
        onChange={(query) => onChange({ ...value, query })}
        placeholder="Search name, egg or owner"
      />
      <div className="flex gap-1 rounded-lg border bg-muted/40 p-1">
        {options.map((o) => (
          <Button
            key={o.key}
            size="sm"
            variant={value.status === o.key ? "secondary" : "ghost"}
            className="h-7"
            onClick={() => onChange({ ...value, status: o.key })}
          >
            {o.label}
            <span className="text-xs text-muted-foreground tabular-nums">{counts[o.key]}</span>
          </Button>
        ))}
      </div>
    </div>
  )
}
