import { useState } from "react"
import { ForkliftIcon } from "lucide-react"
import { useNavigate } from "react-router"
import { toast } from "sonner"

import { ConfirmDialog } from "@/base/components/confirm-dialog"
import { SwitchField } from "@/base/components/fields"
import { failed, useSettings } from "@/base/lib/queries"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { DangerRow } from "@/features/servers/components/danger-zone"
import { PlacementField } from "@/features/servers/components/placement-fields"
import { serverName } from "@/lib/format"
import { useMigrateServer } from "@/lib/queries"
import type { GameServer } from "@/lib/types"

/** Danger zone row: moves the server files to a volume of another storage class (admins only). */
export function MigrateServer({ server }: { server: GameServer }) {
  const name = server.metadata.name
  const navigate = useNavigate()
  const settings = useSettings()
  const current = server.status?.storageClass || server.spec.storageClass || ""
  const options = (settings.data?.storageClasses ?? []).filter((c) => c !== current)
  const [target, setTarget] = useState("")
  const [start, setStart] = useState(false)
  const migrate = useMigrateServer(name, {
    onSuccess: () => {
      toast.success("Storage migration started")
      navigate(`/servers/${name}`)
    },
    onError: failed("start the storage migration"),
  })
  const failure = server.status?.migration?.error

  return (
    <DangerRow
      title="Migrate storage class"
      description={
        failure
          ? `The last migration failed: ${failure}`
          : options.length
            ? "Moves everything incl. backups to a new volume of the target storage class."
            : "No storage class available to migrate."
      }
    >
      <ConfirmDialog
        onOpenChange={() => {
          setTarget("")
          setStart(false)
        }}
        trigger={
          <Button variant="outline" disabled={!options.length || migrate.isPending}>
            <ForkliftIcon />
            Migrate
          </Button>
        }
        title={`Migrate ${serverName(server)}?`}
        description="The server stops and stays locked until its files are copied and checked. The old volume is deleted then."
        confirmLabel="Migrate"
        disabled={!target || migrate.isPending}
        onConfirm={() => migrate.mutate({ storageClass: target, startOnCompletion: start })}
      >
        <FieldGroup>
          <PlacementField
            id="migrate-storage"
            label="Storage class"
            hint={current && `Current storage class: ${current}`}
            value={target}
            options={options}
            defaultName={settings.data?.defaultStorageClass}
            placeholder="Choose a storage class"
            onChange={setTarget}
          />
          <SwitchField
            id="migrate-start"
            label="Start the server after the migration"
            checked={start}
            onChange={setStart}
          />
        </FieldGroup>
      </ConfirmDialog>
    </DangerRow>
  )
}
