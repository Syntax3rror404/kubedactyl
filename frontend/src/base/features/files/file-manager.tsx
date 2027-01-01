import { useState, type ReactNode } from "react"
import { FolderIcon, UploadIcon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/base/components/confirm-dialog"
import { EmptyState, QueryState } from "@/base/components/query-state"
import { FileBreadcrumb } from "@/base/features/files/components/file-breadcrumb"
import { FileEditorDialog } from "@/base/features/files/components/file-editor-dialog"
import { FileNameDialog } from "@/base/features/files/components/file-name-dialog"
import { FileTable, type FileActions } from "@/base/features/files/components/file-table"
import { FileToolbar } from "@/base/features/files/components/file-toolbar"
import { FileUploadDialog } from "@/base/features/files/components/file-upload-dialog"
import { FilesSessionGate } from "@/base/features/files/components/files-session-gate"
import { FilesStopCountdown } from "@/base/features/files/components/files-stop-countdown"
import { useDesktopDrop } from "@/base/features/files/hooks/use-desktop-drop"
import { isEditable, joinPath, uploadedText } from "@/base/features/files/lib/files"
import { baseUrls } from "@/base/lib/api"
import {
  failed,
  useCompressFiles,
  useCreateFolder,
  useDecompressFile,
  useDeleteFiles,
  useFileList,
  useRefreshFiles,
  useRenameFiles,
  useUploadFiles,
  type useFilesSession,
} from "@/base/lib/queries"
import type { FileEntry } from "@/base/lib/types"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

type Dialog =
  | { kind: "folder" }
  | { kind: "newfile" }
  | { kind: "upload" }
  | { kind: "rename"; entry: FileEntry }
  | { kind: "edit"; file: string; isNew?: boolean }
  | { kind: "delete"; names: string[] }
  | null

// One name, or how many entries (toasts).
const entriesText = (names: string[]) => (names.length === 1 ? names[0] : `${names.length} items`)

/**
 * The file manager of one place with files: browse, edit, upload, download, move, archives. The page opens the file
 * container (useFilesSession) and keeps the current folder in its URL.
 *
 * Usage:
 *   const files = useFilesSession("/servers/paper/files")
 *   <FileManager files={files} root="container" dir={dir} onNavigate={setDir} />
 */
export function FileManager({
  files,
  root,
  dir,
  onNavigate,
  actions: appActions,
  onArchiveJob,
  children,
}: {
  files: ReturnType<typeof useFilesSession>
  /** Name of the top folder in the path. */
  root: string
  dir: string
  onNavigate: (dir: string) => void
  /** More buttons of the app in the toolbar. */
  actions?: ReactNode
  /** Set when packing and extracting run as background jobs: called once one started, the app reports its end. */
  onArchiveJob?: () => void
  /** Shown above the listing, e.g. running jobs. */
  children?: ReactNode
}) {
  const { path, ready } = files
  const refresh = useRefreshFiles(path)
  const list = useFileList(path, dir, ready)
  const items = list.data?.items ?? []
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [dialog, setDialog] = useState<Dialog>(null)
  const closeDialog = () => setDialog(null)

  // A browser history change can switch folders with a confirmation still open.
  const [location, setLocation] = useState({ path, dir })
  if (location.path !== path || location.dir !== dir) {
    setLocation({ path, dir })
    setSelected(new Set())
    if (location.path !== path || dialog?.kind !== "edit") closeDialog()
  } else if (selected.size && list.data) {
    const visible = new Set(items.map((item) => item.name))
    const remaining = [...selected].filter((name) => visible.has(name))
    if (remaining.length !== selected.size) setSelected(new Set(remaining))
  }

  // Listings reload in the hooks. Renames and moves share one hook, so their messages are passed to mutate.
  const uploadFiles = useUploadFiles(path, { onError: failed("upload the files") })
  const renameFiles = useRenameFiles(path)
  const createFolder = useCreateFolder(path, { onError: failed("create the folder") })
  const compressFiles = useCompressFiles(path, {
    onSuccess: (_, { names }) => (onArchiveJob ? onArchiveJob() : toast.success(`${entriesText(names)} compressed`)),
    onError: failed("compress the files"),
  })
  const decompressFile = useDecompressFile(path, {
    onSuccess: (_, { name }) => (onArchiveJob ? onArchiveJob() : toast.success(`${name} extracted`)),
    onError: failed("extract the archive"),
  })
  const deleteFiles = useDeleteFiles(path, {
    onSuccess: (_, { names }) => {
      setSelected(new Set())
      toast.success(`${entriesText(names)} deleted`)
    },
    onError: failed("delete the files"),
  })
  const drop = useDesktopDrop(ready, (dropped) =>
    uploadFiles.mutate({ dir, files: dropped }, { onSuccess: () => toast.success(uploadedText(dropped)) }),
  )
  const move = (names: string[], target: string) => {
    if (target === dir || names.length === 0) return
    const moves = names.map((n) => ({ dir: "/", from: joinPath(dir, n), to: joinPath(target, n) }))
    renameFiles.mutate(moves, {
      onSuccess: () => {
        setSelected(new Set())
        toast.success(`${entriesText(names)} moved to ${target}`)
      },
      onError: failed("move the files"),
    })
  }
  const compress = (names: string[]) => compressFiles.mutate({ dir, names })
  const deleting = dialog?.kind === "delete" ? dialog.names : null
  const pathOf = (e: FileEntry) => joinPath(dir, e.name)

  const actions: FileActions = {
    open: (e) => {
      if (e.isDirectory) return onNavigate(pathOf(e))
      if (!isEditable(e)) return window.location.assign(actions.downloadUrl(e))
      actions.edit(e)
    },
    edit: (e) => setDialog({ kind: "edit", file: pathOf(e) }),
    downloadUrl: (e) => baseUrls.fileDownload(path, pathOf(e)),
    rename: (e) => setDialog({ kind: "rename", entry: e }),
    decompress: (e) => decompressFile.mutate({ dir, name: e.name }),
    compress: (e) => compress([e.name]),
    delete: (e) => setDialog({ kind: "delete", names: [e.name] }),
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FileBreadcrumb root={root} dir={dir} onNavigate={onNavigate} onDropEntries={ready ? move : undefined} />
        <FileToolbar
          ready={ready}
          selected={selected.size}
          refreshing={list.isFetching}
          onRefresh={refresh}
          onCompress={() => compress([...selected])}
          onDelete={() => setDialog({ kind: "delete", names: [...selected] })}
          onCreate={(kind) => setDialog({ kind })}
        >
          {appActions}
        </FileToolbar>
      </div>

      {children}

      <FilesSessionGate files={files}>
        <Card className="relative py-0" {...drop.handlers}>
          {drop.dropping && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-info bg-info/10 text-sm font-medium text-info backdrop-blur-[1px]">
              <UploadIcon className="mr-2 size-4" />
              Drop to upload into {dir}
            </div>
          )}
          <QueryState
            query={list}
            skeleton={
              <div className="space-y-2 p-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-8" />
                ))}
              </div>
            }
            isEmpty={(data) => data.items.length === 0}
            empty={
              <EmptyState
                variant="card"
                icon={<FolderIcon />}
                title="This folder is empty"
                description="Upload files or create a new one."
              />
            }
          >
            {(data) => (
              <FileTable
                items={data.items}
                dir={dir}
                selected={selected}
                onSelect={setSelected}
                actions={actions}
                onMove={move}
              />
            )}
          </QueryState>
        </Card>
      </FilesSessionGate>

      <FilesStopCountdown session={files.session} updatedAt={files.updatedAt} />
      {ready && items.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Drag files onto a folder to move them, or drop files here to upload.
        </p>
      )}

      {dialog?.kind === "folder" && (
        <FileNameDialog
          title="New folder"
          description={`In ${dir}.`}
          label="Folder name"
          pending={createFolder.isPending}
          onClose={closeDialog}
          onSubmit={(name) =>
            createFolder.mutate(
              { dir, name },
              {
                onSuccess: () => {
                  toast.success(`Folder ${name} created`)
                  closeDialog()
                },
              },
            )
          }
        />
      )}
      {dialog?.kind === "newfile" && (
        <FileNameDialog
          title="New file"
          description={`In ${dir}.`}
          label="File name"
          onClose={closeDialog}
          onSubmit={(name) => setDialog({ kind: "edit", file: joinPath(dir, name), isNew: true })}
        />
      )}
      {dialog?.kind === "rename" && (
        <FileNameDialog
          title="Rename or move"
          description="Use / to move it into a folder."
          label="New name"
          initial={dialog.entry.name}
          pending={renameFiles.isPending}
          onClose={closeDialog}
          onSubmit={(to) =>
            renameFiles.mutate([{ dir, from: dialog.entry.name, to }], {
              onSuccess: () => {
                toast.success(`${dialog.entry.name} renamed to ${to}`)
                closeDialog()
              },
              onError: failed("rename the file"),
            })
          }
        />
      )}
      {dialog?.kind === "upload" && <FileUploadDialog path={path} dir={dir} onClose={closeDialog} />}
      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onOpenChange={(o) => !o && closeDialog()}
        title={`Delete ${entriesText(deleting ?? [])}?`}
        description="Folders are deleted with all their contents. This cannot be undone."
        confirmLabel="Delete"
        disabled={!ready || deleteFiles.isPending}
        destructive
        onConfirm={() => deleting && deleteFiles.mutate({ dir, names: deleting })}
      />
      {dialog?.kind === "edit" && (
        <FileEditorDialog
          path={path}
          file={dialog.file}
          isNew={dialog.isNew}
          onClose={() => {
            closeDialog()
            refresh()
          }}
        />
      )}
    </div>
  )
}
