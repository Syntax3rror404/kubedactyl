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
  // Ready once during this visit: tells "not started yet" from "stopped after inactivity".
  const [wasReady, setWasReady] = useState(false)
  const qc = useQueryClient()
  const track = (s: FilesSession) => {
    if (s.ready) setWasReady(true)
    // The light on the Files tab follows at once (see useFilesPodState).
    qc.setQueryData(baseKeys.filesPodState(path), s)
    return s
  }
  const open = useQuery({
    queryKey: baseKeys.filesOpen(path),
    queryFn: () => baseApi.files.openSession(path).then(track),
    staleTime: Infinity,
    gcTime: 0,
  })
  // Polling the state is no activity, so an open tab does not keep the container alive. Until it was ready once,
  // the poll keeps asking for it: the start can take over a minute and a pod that vanished meanwhile comes back.
  const state = useQuery({
    queryKey: baseKeys.filesSession(path),
    queryFn: () => (wasReady ? baseApi.files.getSession(path) : baseApi.files.openSession(path)).then(track),
    enabled: open.isSuccess,
    // Ready: every 5 s, so the countdown of the file page follows file operations quickly.
    refetchInterval: (q) => (q.state.data?.ready ? 5_000 : 1_500),
  })
  const session = state.data ?? open.data
  const view: FilesView = session?.ready ? "ready" : wasReady && session?.state !== "Starting" ? "stopped" : "starting"

  return {
    path,
    session,
    // When the session answer arrived (its stopsInSeconds count from then).
    updatedAt: state.data ? state.dataUpdatedAt : open.dataUpdatedAt,
    view,
    ready: view === "ready",
    error: open.error ?? state.error,
    restart: () => {
      setWasReady(false)
      void open.refetch().then(() => state.refetch())
    },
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
