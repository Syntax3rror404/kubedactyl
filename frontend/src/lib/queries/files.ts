import { useQueryClient } from "@tanstack/react-query"

import { refresh, refreshAll, useApiMutation, type MutationCallbacks } from "@/base/lib/queries/mutation"
import { api, serverFiles } from "@/lib/api"
import { keys } from "@/lib/queries/keys"
import { refreshJobs } from "@/lib/queries/servers"
import type { ServerJob } from "@/lib/types"

/** Reloads the file listings and backups of a server, e.g. after a background job changed the files. */
export function useRefreshServerFiles(server: string) {
  const qc = useQueryClient()
  return () => {
    refreshAll(qc, keys.allFiles(serverFiles(server)))
    refresh(qc, keys.backups(server))
  }
}

/** Starts a download job from a URL into dir; the job list shows its progress. */
export const usePullFile = (
  server: string,
  cb?: MutationCallbacks<ServerJob, { url: string; dir: string; filename?: string }>,
) => useApiMutation(({ url, dir, filename }) => api.files.pull(server, url, dir, filename), refreshJobs(server), cb)
