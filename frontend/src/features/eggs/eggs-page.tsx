import { useState } from "react"
import { EggIcon as EggLucide, PlusIcon } from "lucide-react"
import { Link } from "react-router"

import { CardGrid, EmptyState, QueryState, SkeletonGrid } from "@/base/components/query-state"
import { ScrollableTabsList } from "@/base/components/scrollable-tabs-list"
import { SearchInput } from "@/base/components/search-input"
import { useTabParam } from "@/base/hooks/use-tab-param"
import { PageHeader } from "@/base/layout/page-header"
import { EggCountBadge } from "@/components/common/egg-count-badge"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsContent, TabsTrigger } from "@/components/ui/tabs"
import { EggCard } from "@/features/eggs/components/egg-card"
import { EggImportDialog } from "@/features/eggs/components/egg-import-dialog"
import { EggLibrary } from "@/features/eggs/components/egg-library"
import { matches } from "@/lib/format"
import { useEggs, useLibrary, useServers } from "@/lib/queries"

/**
 * /eggs (admins): the installed eggs (import from a file or URL, or create one with the wizard)
 * and the library: the eggs of git repositories, ready to install (?tab=library).
 */
export function EggsPage() {
  const [tab, setTab] = useTabParam("installed")
  const [search, setSearch] = useState("")
  const installed = useEggs().data
  // Loaded with the page for its count; the panel keeps the repositories for 15 minutes, so GitHub is not asked
  // on every visit.
  const library = useLibrary().data
  return (
    <div className="space-y-6">
      <PageHeader
        title="Eggs"
        description="Server templates from Pterodactyl (PTDL_v1/v2) and Pelican (PLCN_v1-v3)."
        actions={
          <>
            <Link to="/eggs/new" className={buttonVariants({ variant: "outline" })}>
              <PlusIcon />
              New egg
            </Link>
            <EggImportDialog />
          </>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <ScrollableTabsList>
            <TabsTrigger value="installed">
              Installed
              {installed && <EggCountBadge count={installed.length} />}
            </TabsTrigger>
            <TabsTrigger value="library">
              Library
              {library && <EggCountBadge count={library.reduce((n, r) => n + r.eggs.length, 0)} />}
            </TabsTrigger>
          </ScrollableTabsList>
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, author or tag" />
        </div>
        <TabsContent value="installed" className="pt-4">
          <InstalledEggs search={search} />
        </TabsContent>
        <TabsContent value="library" className="pt-4">
          <EggLibrary search={search} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function InstalledEggs({ search }: { search: string }) {
  const eggs = useEggs()
  const servers = useServers()
  const usage = new Map<string, number>()
  servers.data?.forEach((s) => usage.set(s.spec.eggRef, (usage.get(s.spec.eggRef) ?? 0) + 1))
  return (
    <QueryState
      query={eggs}
      skeleton={<SkeletonGrid />}
      empty={
        <EmptyState
          icon={<EggLucide />}
          title="No eggs installed"
          description="Install one from the library, import a file or URL, or create your own."
        >
          <Link to="/eggs?tab=library" className={buttonVariants({ variant: "outline" })}>
            Open the library
          </Link>
          <EggImportDialog />
        </EmptyState>
      }
    >
      {(list) => {
        const shown = list.filter((e) =>
          matches(search, e.spec.displayName, e.spec.author, e.spec.description, ...(e.spec.tags ?? [])),
        )
        return shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">No egg matches the search.</p>
        ) : (
          <CardGrid>
            {shown.map((egg) => (
              <EggCard key={egg.metadata.uid} egg={egg} servers={usage.get(egg.metadata.name) ?? 0} />
            ))}
          </CardGrid>
        )
      }}
    </QueryState>
  )
}
