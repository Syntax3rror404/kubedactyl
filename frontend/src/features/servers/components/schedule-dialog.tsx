import { SaveIcon } from "lucide-react"

import { FormField, SelectField, SwitchField, TextField } from "@/base/components/fields"
import { FormDialog } from "@/base/components/form-dialog"
import { useDraft } from "@/base/hooks/use-draft"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ScheduleSteps } from "@/features/servers/components/schedule-steps"
import { cronPresets, describeCron, eventLabels, MAX_STOP_DELAY } from "@/features/servers/lib/schedules"
import type { Schedule, ScheduleEvent } from "@/lib/types"

const events = (Object.keys(eventLabels) as ScheduleEvent[]).map((value) => ({ value, label: eventLabels[value] }))

/**
 * Create or edit a schedule (name, cron expression with presets, condition, steps) or a task: a
 * schedule with an event instead of a cron expression, whose steps are console commands only.
 */
export function ScheduleDialog({
  initial,
  isNew,
  timeZone,
  takenNames,
  saving,
  conflict,
  errors,
  onSubmit,
  onClose,
}: {
  initial: Schedule
  isNew: boolean
  timeZone: string
  takenNames: string[]
  saving: boolean
  conflict?: string
  errors: Record<string, string>
  onSubmit: (s: Schedule) => void
  onClose: () => void
}) {
  const { draft: s, set } = useDraft<Schedule>(initial)
  const isTask = !!initial.event
  const noun = isTask ? "task" : "schedule"
  const description = isTask ? "" : describeCron(s.cron ?? "")
  const name = s.name.trim()
  const nameTaken = takenNames.some((n) => n.toLowerCase() === name.toLowerCase())
  const tasksValid = s.tasks.length > 0 && s.tasks.every((t) => t.action !== "command" || t.payload?.trim())
  const stopDelay = s.event === "stopping" ? s.tasks.reduce((sum, t) => sum + (t.delaySeconds ?? 0), 0) : 0
  const tooSlow = stopDelay > MAX_STOP_DELAY
  const valid = name !== "" && !nameTaken && description !== null && tasksValid && !tooSlow

  return (
    <FormDialog
      className="sm:max-w-2xl"
      title={isNew ? `New ${noun}` : `Edit ${initial.name}`}
      description={
        isTask
          ? "The steps run one after another. Before a stop, the server stays online until they are done."
          : `The steps run one after another. Times are in the panel time zone (${timeZone}).`
      }
      submit={`Save ${noun}`}
      icon={<SaveIcon />}
      pending={saving}
      disabled={!valid || !!conflict}
      onSubmit={() => onSubmit({ ...s, name, cron: isTask ? undefined : s.cron?.trim() })}
      onClose={onClose}
    >
      <TextField
        id="schedule-name"
        label="Name"
        error={nameTaken ? "A schedule or task with this name exists already." : undefined}
        maxLength={50}
        placeholder="Daily restart"
        value={s.name}
        onChange={(v) => set("name", v)}
      />
      {isTask ? (
        <SelectField
          id="task-event"
          label="When"
          hint={
            s.event === "stopping"
              ? `Runs on stop and restart (not on kill or a crash); the delays may add up to ${MAX_STOP_DELAY} seconds.`
              : "Runs once the server is marked as running (its startup line appeared)."
          }
          items={events}
          value={s.event ?? null}
          onChange={(v) => set("event", v)}
        />
      ) : (
        <FormField
          id="schedule-cron"
          label="When"
          hint={description}
          error={
            description === null
              ? "Not a valid cron expression (minute hour day month weekday, or @daily, @hourly, …)."
              : undefined
          }
        >
          {(control) => (
            <>
              <div className="flex flex-wrap gap-1.5">
                {cronPresets.map((p) => (
                  <Button
                    key={p.cron}
                    size="sm"
                    variant={s.cron === p.cron ? "secondary" : "outline"}
                    className="h-7 text-xs"
                    onClick={() => set("cron", p.cron)}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
              <Input
                {...control}
                className="font-mono"
                value={s.cron}
                onChange={(e) => set("cron", e.target.value)}
                placeholder="0 4 * * *"
              />
            </>
          )}
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <SwitchField id="schedule-enabled" label="Enabled" checked={s.enabled} onChange={(v) => set("enabled", v)} />
        {!isTask && (
          <SwitchField
            id="schedule-online"
            label="Only when the server is online"
            checked={s.onlyWhenOnline ?? false}
            onChange={(v) => set("onlyWhenOnline", v)}
          />
        )}
      </div>
      <ScheduleSteps tasks={s.tasks} isTask={isTask} onChange={(tasks) => set("tasks", tasks)} />
      {tooSlow && (
        <FieldError>
          The delays add up to {stopDelay} seconds, at most {MAX_STOP_DELAY} before a stop.
        </FieldError>
      )}
      <FieldError>{conflict ?? errors.form}</FieldError>
    </FormDialog>
  )
}
