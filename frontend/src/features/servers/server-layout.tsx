import {
  AlertTriangleIcon,
  ArchiveIcon,
  CalendarClockIcon,
  DownloadCloudIcon,
  FolderIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  StethoscopeIcon,
  TerminalIcon,
  TicketIcon,
  ZapIcon,
} from "lucide-react"
import { Link, Navigate, Outlet, useLocation, useParams } from "react-router"

import { Callout } from "@/base/components/callout"
import { CopyButton } from "@/base/components/copy-button"
import { QueryState } from "@/base/components/query-state"
import { ScrollableTabsList } from "@/base/components/scrollable-tabs-list"
import { FilesPodLight } from "@/base/features/files/components/files-pod-light"
import { useAuth } from "@/base/hooks/use-auth"
import { PageHeader } from "@/base/layout/page-header"
import { useSettings } from "@/base/lib/queries"
import { EggIcon } from "@/components/common/egg-icon"
import { RemovingBadge, StatusBadge, SuspendedBadge } from "@/components/common/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsTrigger } from "@/components/ui/tabs"
import {
  MigrationNotice,
  RemovingNotice,
  SuspendedBanner,
  SuspendedNotice,
} from "@/features/servers/components/locked-notice"
import { PowerControls } from "@/features/servers/components/power-controls"
import { RestartBanner } from "@/features/servers/components/restart-banner"
import { ServerNoticeDialog } from "@/features/servers/components/server-notice-dialog"
import { serverFiles } from "@/lib/api"
import {
  isMigrating,
  isRemoving,
  phaseOf,
  serverAccess,
  serverAddresses,
  serverEggName,
  serverName,
  serverOwner,
} from "@/lib/format"
import { useEgg, useServer } from "@/lib/queries"
import type { Egg, GameServer } from "@/lib/types"

export interface ServerContext {
  server: GameServer
  egg?: Egg
}

const tabs = [
  { to: "", label: "Console", icon: TerminalIcon },
  { to: "files", label: "Files", icon: FolderIcon },
  { to: "startup", label: "Startup", icon: SlidersHorizontalIcon },
  { to: "schedules", label: "Schedules", icon: CalendarClockIcon },
  { to: "tasks", label: "Tasks", icon: ZapIcon },
  { to: "backups", label: "Backups", icon: ArchiveIcon },
  { to: "diagnostics", label: "Diagnostics", icon: StethoscopeIcon },
  { to: "settings", label: "Settings", icon: SettingsIcon },
]

/**
 * Frame of all server pages: header with status and power buttons, tabs and notices. Suspended servers are locked for
 * their owners, servers being removed or migrated for everyone.
 */
export function ServerLayout() {
  const { server: name = "" } = useParams()
  const server = useServer(name)
  return (
    <QueryState
      query={server}
      skeleton={
        <div className="space-y-6">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-[60vh] rounded-2xl" />
        </div>
      }
    >
      {(gs) => <ServerFrame gs={gs} />}
    </QueryState>
  )
}

function ServerFrame({ gs }: { gs: GameServer }) {
  const name = gs.metadata.name
  const { pathname } = useLocation()
  const egg = useEgg(gs.spec.eggRef)
  const settings = useSettings()
  const domain = settings.data?.externalDomain
  const { isAdmin, user } = useAuth()
  // A subuser sees only the console of a server shared with it.
  const full = serverAccess(gs, user) === "full"
  const phase = phaseOf(gs)
  const addresses = serverAddresses(gs, domain)
  const base = `/servers/${name}`
  const current = pathname.slice(base.length).replace(/^\//, "").split("/")[0]
  // Owners of a suspended server only see the notice; admins keep full access. A server being removed or migrated
  // is locked for everyone.
  const removing = isRemoving(gs)
  const migrating = isMigrating(gs)
  const suspended = !!gs.spec.suspended
  const locked = removing || migrating || (suspended && !isAdmin)
  const eggName = serverEggName(gs, egg.data)
  const installer = egg.data?.spec.install?.container
  // The owner invites subusers for the server from here (account page, server picked).
  const invite = !removing && serverOwner(gs) === user.username && (settings.data?.subusersPerUser ?? 0) > 0
  // The other tabs of a shared server would only get 403 answers (opened by URL).
  if (!full && current !== "") return <Navigate to={base} replace />

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<EggIcon name={eggName} icon={egg.data?.spec.icon} className="size-14 rounded-xl" />}
        title={serverName(gs)}
        badges={
          <>
            {removing ? <RemovingBadge /> : <StatusBadge phase={phase} />}
            {suspended && <SuspendedBadge />}
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Link to={`/eggs/${gs.spec.eggRef}`} className="hover:text-foreground">
              {eggName}
            </Link>
            <span>·</span>
            {addresses.length ? (
              addresses.map((address) => (
                <span key={address} className="inline-flex items-center text-foreground tabular-nums">
                  {address}
                  <CopyButton value={address} label="Copy address" />
                </span>
              ))
            ) : (
              <span>waiting for load balancer IP…</span>
            )}
          </span>
        }
        actions={
          (removing || !locked) && (
            <div className="flex items-center gap-1.5">
              {invite && (
                <Link to={`/account?invite=${name}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                  <TicketIcon />
                  Invite
                </Link>
              )}
              <PowerControls server={gs} />
            </div>
          )
        }
      />

      {/* Users see the administrator's notice every time they open a server. */}
      <ServerNoticeDialog server={name} notice={isAdmin ? undefined : settings.data?.serverNotice} />
      {!locked && full && <RestartBanner server={gs} />}
      {suspended && !locked && <SuspendedBanner server={gs} />}

      {phase === "Installing" && !locked && (
        <Callout
          tone="info"
          icon={<DownloadCloudIcon />}
          title={`Running the install script${installer ? ` in ${installer}` : ""}…`}
          progress
        >
          <p className="text-muted-foreground">Follow the output in the console. {gs.status?.message}</p>
        </Callout>
      )}
      {gs.status?.message && phase !== "Installing" && !suspended && !locked && (
        <Callout tone="warning" icon={<AlertTriangleIcon />}>
          <p className="break-all">{gs.status.message}</p>
        </Callout>
      )}

      {removing ? (
        <RemovingNotice />
      ) : migrating ? (
        <MigrationNotice server={gs} isAdmin={isAdmin} />
      ) : locked ? (
        <SuspendedNotice />
      ) : (
        <>
          <Tabs value={current}>
            <ScrollableTabsList>
              {(full ? tabs : tabs.slice(0, 1)).map((t) => (
                <TabsTrigger
                  key={t.to}
                  value={t.to}
                  nativeButton={false}
                  render={<Link to={t.to ? `${base}/${t.to}` : base} />}
                >
                  <t.icon />
                  {t.label}
                  {t.to === "files" && <FilesPodLight path={serverFiles(name)} />}
                </TabsTrigger>
              ))}
            </ScrollableTabsList>
          </Tabs>

          {/* Keyed by server so form state of the tabs starts fresh for every server */}
          <Outlet key={name} context={{ server: gs, egg: egg.data } satisfies ServerContext} />
        </>
      )}
    </div>
  )
}
