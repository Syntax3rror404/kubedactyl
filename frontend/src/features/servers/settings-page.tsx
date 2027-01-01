import { useMemo } from "react"
import { SaveIcon } from "lucide-react"
import { useOutletContext } from "react-router"
import { toast } from "sonner"

import { UnsavedGuard } from "@/base/components/unsaved-guard"
import { useAuth } from "@/base/hooks/use-auth"
import { useStoredDraft } from "@/base/hooks/use-draft"
import { failed, useSettings } from "@/base/lib/queries"
import { fieldErrors } from "@/base/lib/validation"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { DangerZone } from "@/features/servers/components/danger-zone"
import { GeneralCard } from "@/features/servers/components/general-card"
import { KubernetesCard } from "@/features/servers/components/kubernetes-card"
import { NetworkCard } from "@/features/servers/components/network-card"
import { ResourcesCard, ResourceSummary } from "@/features/servers/components/resources-card"
import { ServerDraftWarning } from "@/features/servers/components/server-draft-warning"
import { SharingCard } from "@/features/servers/components/sharing-card"
import { settingsChanges, settingsDraft } from "@/features/servers/lib/settings-draft"
import type { ServerContext } from "@/features/servers/server-layout"
import { useUpdateServer } from "@/lib/queries"

/**
 * /servers/:server/settings: the settings cards (also the subusers who see the server), one save button for all of
 * them, and the danger zone.
 */
export function SettingsPage() {
  const { server } = useOutletContext<ServerContext>()
  const { isAdmin } = useAuth()
  const settings = useSettings()
  const saved = useMemo(() => settingsDraft(server), [server])
  const save = useUpdateServer(server.metadata.name, {
    onSuccess: () => {
      toast.success("Settings saved", {
        description: "Network and disk changes apply now, CPU and memory on the next start.",
      })
    },
    onError: failed("save the settings"),
  })
  const { draft, patch: onChange, dirty, stale, reset, accept, base } = useStoredDraft(saved, save.isPending)
  const errors = fieldErrors(save.error)
  const cards = { server, draft, onChange, errors }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <UnsavedGuard when={dirty} />
      {stale && <ServerDraftWarning onDiscard={reset} />}
      <GeneralCard {...cards} isAdmin={isAdmin} />
      {isAdmin ? (
        <ResourcesCard {...cards} />
      ) : (
        <ResourceSummary server={server} domain={settings.data?.externalDomain} />
      )}
      <NetworkCard {...cards} isAdmin={isAdmin} />
      <SharingCard {...cards} />
      {isAdmin && <KubernetesCard server={server} />}

      <div className="flex justify-end lg:col-span-2">
        <Button
          size="lg"
          disabled={!dirty || stale || save.isPending || (isAdmin && draft.ports.length === 0)}
          onClick={() =>
            save.mutate(
              { ...settingsChanges(base, draft, isAdmin), generation: server.metadata.generation },
              { onSuccess: (gs) => accept(settingsDraft(gs)) },
            )
          }
        >
          {save.isPending ? <Spinner /> : <SaveIcon />}
          Save settings
        </Button>
      </div>

      <DangerZone server={server} className="lg:col-span-2" isAdmin={isAdmin} />
    </div>
  )
}
