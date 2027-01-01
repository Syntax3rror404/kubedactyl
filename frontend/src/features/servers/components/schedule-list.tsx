import { useState } from "react"
import { CalendarClockIcon, PlusIcon, RotateCwIcon, ZapIcon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/base/components/confirm-dialog"
import { EmptyState, QueryState } from "@/base/components/query-state"
import { ApiError } from "@/base/lib/api"
import { failed } from "@/base/lib/queries"
import { fieldErrors } from "@/base/lib/validation"
import { Button } from "@/components/ui/button"
import { ScheduleCard } from "@/features/servers/components/schedule-card"
import { ScheduleDialog } from "@/features/servers/components/schedule-dialog"
import { dailyRestart, emptySchedule, emptyTask, goodbyeTask } from "@/features/servers/lib/schedules"
import { useRunSchedule, useSchedules, useUpdateSchedules } from "@/lib/queries"
import type { Schedule, ScheduleList as ScheduleData, ScheduleView } from "@/lib/types"

// One state for all dialogs of the page; original is the saved name of the edited entry (null = new entry).
type Dialog =
  { kind: "edit"; schedule: Schedule; original: string | null } | { kind: "delete"; schedule: Schedule } | null

const plain = ({ name, cron, event, enabled, onlyWhenOnline, tasks }: ScheduleView | Schedule): Schedule => ({
  name,
  cron,
  event,
  enabled,
  onlyWhenOnline,
  tasks,
})

// What differs between the Schedules tab (cron) and the Tasks tab (events).
const kinds = {
  schedule: {
    noun: "Schedule",
    intro: "Run console commands and power actions at fixed times.",
    empty: "Restart the server every night, send announcements or run commands regularly.",
    icon: <CalendarClockIcon />,
    create: emptySchedule,
    preset: { label: "Daily restart at 04:00", icon: <RotateCwIcon />, schedule: dailyRestart },
    show: (s: ScheduleView) => !s.event,
  },
  task: {
    noun: "Task",
    intro: "Console commands after a start or before a stop. The stop waits for them.",
    empty: "Greet players after a start, or warn them and save the world before a stop.",
    icon: <ZapIcon />,
    create: emptyTask,
    preset: { label: "Warn and save before stopping", icon: <ZapIcon />, schedule: goodbyeTask },
    show: (s: ScheduleView) => !!s.event,
  },
}

type Kind = keyof typeof kinds

/**
 * The schedules of a server: either the cron based ones (Schedules tab) or the ones that run
 * at events (Tasks tab). Both are saved together as the server's schedule list.
 */
export function ScheduleList({ server, kind }: { server: string; kind: Kind }) {
  const list = useSchedules(server)
  return (
    <QueryState query={list}>
      {(data) => <Schedules server={server} data={data} kind={kind} reload={() => void list.refetch()} />}
    </QueryState>
  )
}

function Schedules({
  server,
  data: { items, timeZone, generation },
  kind,
  reload,
}: {
  server: string
  data: ScheduleData
  kind: Kind
  reload: () => void
}) {
  const k = kinds[kind]
  const [dialog, setDialog] = useState<Dialog>(null)
  const save = useUpdateSchedules(server, {
    onSuccess: () => setDialog(null),
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) reload()
    },
  })
  // Saves from the dialog show their error there; toggles and deletes as a toast.
  const saveList = (next: Schedule[], done: string, fromDialog = false) =>
    save.mutate(
      { items: next, generation },
      {
        onSuccess: () => toast.success(`${k.noun} ${done}`),
        onError: fromDialog ? undefined : failed(`save the ${k.noun.toLowerCase()}s`),
      },
    )
  const run = useRunSchedule(server, {
    onSuccess: (_, name) => toast.success(`${k.noun} “${name}” started`, { description: "Follow it in the console." }),
    onError: failed(`run the ${k.noun.toLowerCase()}`),
  })
  const editing = dialog?.kind === "edit" ? dialog : null
  const deleting = dialog?.kind === "delete" ? dialog.schedule : null
  const shown = items.filter(k.show)
  const original = deleting ?? (editing?.original ? editing.schedule : null)
  const current = original && items.find((s) => s.name === original.name)
  const stale = !!original && (!current || JSON.stringify(plain(current)) !== JSON.stringify(original))
  const changed = "This entry changed or was removed. Close the dialog and review the current list."

  // By name, not position: the list can change while the dialog is open.
  const replace = (original: string | null, s: Schedule, fromDialog = false) => {
    const next = items.map(plain)
    const i = next.findIndex((x) => x.name === original)
    if (original === null) next.push(s)
    else if (i < 0 || stale) return
    else next[i] = s
    saveList(next, original === null ? "created" : "saved", fromDialog)
  }
  const remove = (name: string) => saveList(items.filter((s) => s.name !== name).map(plain), "deleted")
  const edit = (schedule: Schedule, original: string | null = null) => {
    save.reset()
    setDialog({ kind: "edit", schedule, original })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {k.intro} {kind === "schedule" && `Time zone: ${timeZone}.`}
        </p>
        {shown.length > 0 && (
          <Button size="sm" onClick={() => edit(k.create())}>
            <PlusIcon />
            New {k.noun.toLowerCase()}
          </Button>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon={k.icon} title={`No ${k.noun.toLowerCase()}s yet`} description={k.empty}>
          <Button variant="outline" onClick={() => edit(k.preset.schedule())}>
            {k.preset.icon}
            {k.preset.label}
          </Button>
          <Button onClick={() => edit(k.create())}>
            <PlusIcon />
            New {k.noun.toLowerCase()}
          </Button>
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((s) => (
            <ScheduleCard
              key={s.name}
              schedule={s}
              timeZone={timeZone}
              busy={save.isPending}
              onToggle={(enabled) => replace(s.name, { ...plain(s), enabled })}
              onRun={() => run.mutate(s.name)}
              onEdit={() => edit(plain(s), s.name)}
              onDelete={() => setDialog({ kind: "delete", schedule: plain(s) })}
            />
          ))}
        </div>
      )}

      {editing && (
        <ScheduleDialog
          initial={editing.schedule}
          isNew={editing.original === null}
          timeZone={timeZone}
          takenNames={items.filter((s) => s.name !== editing.original).map((s) => s.name)}
          saving={save.isPending}
          conflict={stale ? changed : undefined}
          errors={fieldErrors(save.error)}
          onSubmit={(s) => replace(editing.original, s, true)}
          onClose={() => (setDialog(null), save.reset())}
        />
      )}

      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Delete ${k.noun.toLowerCase()} “${deleting?.name}”?`}
        description={
          stale ? changed : `The ${k.noun.toLowerCase()} stops running. A run in progress finishes its current step.`
        }
        confirmLabel="Delete"
        destructive
        disabled={stale || save.isPending}
        onConfirm={() => deleting && !stale && remove(deleting.name)}
      />
    </div>
  )
}
