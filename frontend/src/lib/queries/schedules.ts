import { useQuery } from "@tanstack/react-query"

import { refreshes, useApiMutation, type MutationCallbacks } from "@/base/lib/queries/mutation"
import { api } from "@/lib/api"
import { keys } from "@/lib/queries/keys"
import type { ScheduleList, UpdateSchedulesRequest } from "@/lib/types"

/** Schedules of a server; refreshed so "running" and the last result stay current. */
export const useSchedules = (server: string) =>
  useQuery({ queryKey: keys.schedules(server), queryFn: () => api.schedules.list(server), refetchInterval: 10_000 })

/** Saves the whole list of schedules. */
export const useUpdateSchedules = (server: string, cb?: MutationCallbacks<ScheduleList, UpdateSchedulesRequest>) =>
  useApiMutation(
    (body) => api.schedules.update(server, body),
    (qc, list) => {
      const queryKey = keys.schedules(server)
      void qc.cancelQueries({ queryKey, exact: true })
      qc.setQueryData(queryKey, list)
    },
    cb,
  )

/** Runs a schedule now, also a disabled one. */
export const useRunSchedule = (server: string, cb?: MutationCallbacks<void, string>) =>
  useApiMutation((schedule) => api.schedules.run(server, schedule), refreshes(keys.schedules(server)), cb)
