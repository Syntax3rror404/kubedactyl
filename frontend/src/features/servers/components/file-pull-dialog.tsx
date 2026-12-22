import { LinkIcon } from "lucide-react"
import { toast } from "sonner"

import { TextField } from "@/base/components/fields"
import { FormDialog } from "@/base/components/form-dialog"
import { useDraft } from "@/base/hooks/use-draft"
import { failed } from "@/base/lib/queries"
import { usePullFile } from "@/lib/queries"

/** Downloads a file from a URL into the current folder (runs in the file container). */
export function FilePullDialog({ server, dir, onClose }: { server: string; dir: string; onClose: () => void }) {
  const { draft, set } = useDraft({ url: "", filename: "" })
  const url = draft.url.trim()
  const pull = usePullFile(server, {
    onSuccess: (job) => {
      toast.info(`Downloading ${job.label}`)
      onClose()
    },
    onError: failed("start the download"),
  })
  return (
    <FormDialog
      className="sm:max-w-lg"
      title="Download from URL"
      description={
        <>
          The file container downloads the file into <span className="font-medium">{dir}</span>, so large files do not
          go through your browser.
        </>
      }
      submit="Download"
      icon={<LinkIcon />}
      pending={pull.isPending}
      disabled={!/^https?:\/\/\S+$/i.test(url)}
      onSubmit={() => pull.mutate({ url, dir, filename: draft.filename.trim() })}
      onClose={onClose}
    >
      <TextField
        id="pull-url"
        label="URL"
        hint="http or https only; private networks cannot be reached unless the administrator allows them."
        placeholder="https://example.com/plugin.jar"
        autoFocus
        value={draft.url}
        onChange={(v) => set("url", v)}
      />
      <TextField
        id="pull-name"
        label="File name"
        placeholder="from the URL"
        value={draft.filename}
        onChange={(v) => set("filename", v)}
      />
    </FormDialog>
  )
}
