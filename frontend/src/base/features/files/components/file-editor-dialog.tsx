import { useEffect, useEffectEvent, useRef, useState } from "react"
import { SaveIcon } from "lucide-react"
import { toast } from "sonner"

import { CodeEditor } from "@/base/components/code-editor"
import { ConfirmDialog } from "@/base/components/confirm-dialog"
import { QueryState } from "@/base/components/query-state"
import { languageFor } from "@/base/features/files/lib/languages"
import { useBeforeUnload } from "@/base/hooks/use-before-unload"
import { failed, useFileContent, useWriteFile } from "@/base/lib/queries"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"

/** Opens a file in CodeMirror; the editor mounts once the content has loaded. */
export function FileEditorDialog({
  path,
  file,
  isNew,
  onClose,
}: {
  path: string
  file: string
  isNew?: boolean
  onClose: () => void
}) {
  const content = useFileContent(path, file, !isNew)
  // Unsaved changes ask before the dialog closes (button, Esc, click outside) or the tab goes.
  const [dirty, setDirty] = useState(false)
  useBeforeUnload(dirty)
  const [asking, setAsking] = useState(false)
  const close = () => (dirty ? setAsking(true) : onClose())
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="text-base">{file}</DialogTitle>
          <DialogDescription>
            {dirty && <span className="mr-2 font-medium text-warning">● Unsaved changes ·</span>}
            Save with <Kbd>⌘</Kbd> <Kbd>S</Kbd> or <Kbd>Ctrl</Kbd> <Kbd>S</Kbd>
          </DialogDescription>
        </DialogHeader>
        <QueryState query={isNew ? { ...content, data: "" } : content} skeleton={<Skeleton className="h-[60vh]" />}>
          {(initial) => (
            <EditorBody path={path} file={file} isNew={isNew} initial={initial} onClose={close} onDirty={setDirty} />
          )}
        </QueryState>
      </DialogContent>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Discard unsaved changes?"
        description={`The changes to ${file} are lost.`}
        confirmLabel="Discard"
        destructive
        onConfirm={onClose}
      />
    </Dialog>
  )
}

function EditorBody({
  path,
  file,
  initial,
  isNew,
  onClose,
  onDirty,
}: {
  path: string
  file: string
  initial: string
  isNew?: boolean
  onClose: () => void
  onDirty: (dirty: boolean) => void
}) {
  const [value, setValue] = useState(initial)
  const [saved, setSaved] = useState(isNew ? undefined : initial)
  useEffect(() => onDirty(value !== (saved ?? "")), [value, saved, onDirty])
  const writing = useRef(false)
  const save = useWriteFile(path, {
    onSuccess: (_, { content }) => {
      setSaved(content)
      toast.success(`${file} saved`)
    },
    onError: failed("save the file"),
    onSettled: () => {
      writing.current = false
    },
  })
  // Keyboard repeat can start a second request before React renders the disabled button.
  const submit = () => {
    if (writing.current || value === saved) return
    writing.current = true
    save.mutate({ file, content: value })
  }
  const shortcut = useEffectEvent(submit)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault()
        if (!e.repeat) shortcut()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <>
      <CodeEditor value={value} onChange={setValue} language={languageFor(file)} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button disabled={save.isPending || value === saved} onClick={submit}>
          {save.isPending ? <Spinner /> : <SaveIcon />}
          Save
        </Button>
      </DialogFooter>
    </>
  )
}
