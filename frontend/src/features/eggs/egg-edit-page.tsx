import { useState } from "react"
import { InfoIcon, SaveIcon } from "lucide-react"
import { Link, useParams } from "react-router"
import { toast } from "sonner"

import { Callout } from "@/base/components/callout"
import { QueryState } from "@/base/components/query-state"
import { ScrollableTabsList } from "@/base/components/scrollable-tabs-list"
import { UnsavedGuard } from "@/base/components/unsaved-guard"
import { useDraft } from "@/base/hooks/use-draft"
import { PageHeader } from "@/base/layout/page-header"
import { plural } from "@/base/lib/format"
import { failed } from "@/base/lib/queries"
import { fieldErrors } from "@/base/lib/validation"
import { EggIcon } from "@/components/common/egg-icon"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsTrigger } from "@/components/ui/tabs"
import { EggSection } from "@/features/eggs/components/editor/egg-section"
import { errorCount, firstErrorSection, sections, type SectionId } from "@/features/eggs/lib/egg-draft"
import { useEgg, useServers, useUpdateEgg } from "@/lib/queries"
import type { Egg } from "@/lib/types"

/** /eggs/:egg/edit (admins): the egg editor as tabs. */
export function EggEditPage() {
  const { egg: name = "" } = useParams()
  const egg = useEgg(name)
  return (
    <QueryState query={egg} skeleton={<Skeleton className="h-[70vh] rounded-2xl" />}>
      {/* A fresh form for every egg (the saved egg replaces the query data without resetting the form). */}
      {(e) => <EggEditor key={e.metadata.uid} egg={e} />}
    </QueryState>
  )
}

function EggEditor({ egg }: { egg: Egg }) {
  const name = egg.metadata.name
  const servers = useServers().data?.filter((s) => s.spec.eggRef === name).length ?? 0
  const { draft, patch, dirty } = useDraft(egg.spec)
  const [tab, setTab] = useState<SectionId>("config")
  const [saved, setSaved] = useState("")

  const save = useUpdateEgg(name, {
    onSuccess: (e) => {
      setSaved(`/eggs/${name}`)
      toast.success(`Egg “${e.spec.displayName}” saved`)
    },
    onError: (err) => {
      const first = firstErrorSection(err)
      if (first) setTab(first)
      failed("save the egg")(err)
    },
  })
  const errors = fieldErrors(save.error)

  return (
    <div className="space-y-6">
      <UnsavedGuard when={dirty} leaveTo={saved} />
      <PageHeader
        icon={<EggIcon name={draft.displayName} icon={draft.icon} className="size-14 rounded-xl" />}
        title={`Edit ${egg.spec.displayName}`}
        description="Changes apply at the next start, the install script at the next reinstall."
        actions={
          <>
            <Link to={`/eggs/${name}`} className={buttonVariants({ variant: "ghost" })}>
              Cancel
            </Link>
            <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>
              {save.isPending ? <Spinner /> : <SaveIcon />}
              Save changes
            </Button>
          </>
        }
      />
      {servers > 0 && (
        <Callout tone="info" icon={<InfoIcon />}>
          <p>Used by {plural(servers, "server")}. Servers keep their own image, startup and variables.</p>
        </Callout>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <ScrollableTabsList>
          {sections.map((s) => {
            const count = errorCount(errors, s.id)
            return (
              <TabsTrigger key={s.id} value={s.id}>
                {s.title}
                {count > 0 && (
                  <Badge variant="destructive" className="ml-1 h-4 px-1 text-[10px]">
                    {count}
                  </Badge>
                )}
              </TabsTrigger>
            )
          })}
        </ScrollableTabsList>
        {sections.map((s) => (
          <TabsContent key={s.id} value={s.id} className="pt-2">
            <Card>
              <CardHeader>
                <CardTitle>{s.title}</CardTitle>
                <CardDescription>{s.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <EggSection
                  id={s.id}
                  spec={draft}
                  onChange={(changes, reindexed) => {
                    patch(changes)
                    if (reindexed) save.reset()
                  }}
                  errors={errors}
                  self={name}
                />
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
