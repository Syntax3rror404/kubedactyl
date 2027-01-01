import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { baseApi } from "@/base/lib/api"
import { baseKeys } from "@/base/lib/queries/keys"
import { refreshAll, useApiMutation, type MutationCallbacks } from "@/base/lib/queries/mutation"
import type { FilesSession } from "@/base/lib/types"

type FilesView = "ready" | "starting" | "stopped"

/**
 * Starts the file container behind an API path (see baseApi.files) when the file manager opens and follows its state.
 * The container is removed after a minute without file operations; the view then turns "stopped" until the user starts
 * it again.
 */
export function useFilesSession(path: string) {
  const [visit, setVisit] = useState(0)
  const qc = useQueryClient()
  const queryKey = baseKeys.filesSession(path, visit)
  // Opening counts as file activity. Once ready, only observe the container until an explicit restart.
  const state = useQuery({
    queryKey,
    queryFn: async () => {
      const wasReady = qc.getQueryData<{ opened: boolean }>(queryKey)?.opened ?? false
      const session = await (wasReady ? baseApi.files.getSession(path) : baseApi.files.openSession(path))
      qc.setQueryData(baseKeys.filesPodState(path), session)
      return { session, opened: wasReady || session.ready }
    },
    gcTime: 0,
    refetchInterval: (q) => {
      if (q.state.error && !q.state.data?.opened) return false
      return q.state.data?.opened ? 5_000 : 1_500
    },
  })
  const session: FilesSession | undefined = state.data?.session
  const view: FilesView = session?.ready
    ? "ready"
    : state.data?.opened && session?.state !== "Starting"
      ? "stopped"
      : "starting"

  return {
    path,
    session,
    updatedAt: state.dataUpdatedAt,
    view,
    ready: view === "ready",
    error: state.error,
    restart: () => setVisit((v) => v + 1),
  }
}

/**
 * State of the file container for the light on the Files tab. Only reads it (GET), so watching neither starts the
 * container nor keeps it running; useFilesSession writes its answers here. Named after the pod it shows, because
 * useFilesSession is the hook that opens the session.
 */
export const useFilesPodState = (path: string) =>
  useQuery({
    queryKey: baseKeys.filesPodState(path),
    queryFn: () => baseApi.files.getSession(path),
    refetchInterval: (q) => (q.state.data?.state === "Starting" ? 2_000 : 10_000),
  })

/** Entries of a directory; needs the file container. */
export const useFileList = (path: string, dir: string, enabled: boolean) =>
  useQuery({ queryKey: baseKeys.files(path, dir), queryFn: () => baseApi.files.list(path, dir), enabled })

/** Contents of a file for the editor; not kept after the editor closes. */
export const useFileContent = (path: string, file: string, enabled: boolean) =>
  useQuery({
    queryKey: baseKeys.fileContent(path, file),
    queryFn: () => baseApi.files.read(path, file),
    enabled,
    gcTime: 0,
  })

/** Reloads the listings. */
export function useRefreshFiles(path: string) {
  const qc = useQueryClient()
  return () => refreshAll(qc, baseKeys.allFiles(path))
}

/**
 * A file operation: listings reload when it is settled, also after a failure, because a request can fail after it
 * changed some files (a move of several entries, a delete).
 */
function useFilesMutation<TVars>(
  path: string,
  mutationFn: (vars: TVars) => Promise<void>,
  cb: MutationCallbacks<void, TVars> = {},
) {
  const reload = useRefreshFiles(path)
  return useApiMutation(mutationFn, () => {}, {
    ...cb,
    onSettled: (...args) => {
      reload()
      return cb.onSettled?.(...args)
    },
  })
}

/** Saves a file from the editor. */
export const useWriteFile = (path: string, cb?: MutationCallbacks<void, { file: string; content: string }>) =>
  useFilesMutation(path, ({ file, content }) => baseApi.files.write(path, file, content), cb)

/** Uploads files into dir. */
export const useUploadFiles = (path: string, cb?: MutationCallbacks<void, { dir: string; files: File[] }>) =>
  useFilesMutation(path, ({ dir, files }) => baseApi.files.upload(path, dir, files), cb)

/** Creates a folder in dir. */
export const useCreateFolder = (path: string, cb?: MutationCallbacks<void, { dir: string; name: string }>) =>
  useFilesMutation(path, ({ dir, name }) => baseApi.files.createFolder(path, dir, name), cb)

/** Renames entries of dir one after the other; a name with "/" moves the entry into another folder. */
export const useRenameFiles = (
  path: string,
  cb?: MutationCallbacks<void, { dir: string; from: string; to: string }[]>,
) =>
  useFilesMutation(
    path,
    async (renames) => {
      for (const r of renames) await baseApi.files.rename(path, r.dir, r.from, r.to)
    },
    cb,
  )

/** Packs entries of dir into a new archive next to them; an app may answer once a background job for it started. */
export const useCompressFiles = (path: string, cb?: MutationCallbacks<void, { dir: string; names: string[] }>) =>
  useFilesMutation(path, ({ dir, names }) => baseApi.files.compress(path, dir, names), cb)

/** Extracts an archive into its folder; an app may answer once a background job for it started. */
export const useDecompressFile = (path: string, cb?: MutationCallbacks<void, { dir: string; name: string }>) =>
  useFilesMutation(path, ({ dir, name }) => baseApi.files.decompress(path, dir, name), cb)

/** Deletes entries of dir. */
export const useDeleteFiles = (path: string, cb?: MutationCallbacks<void, { dir: string; names: string[] }>) =>
  useFilesMutation(path, ({ dir, names }) => baseApi.files.delete(path, dir, names), cb)
