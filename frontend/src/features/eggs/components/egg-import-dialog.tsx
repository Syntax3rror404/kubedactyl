import { useState } from "react"
import { LinkIcon, PlusIcon, UploadIcon } from "lucide-react"
import { useNavigate } from "react-router"
import { toast } from "sonner"

import { TextField } from "@/base/components/fields"
import { FileDropzone } from "@/base/components/file-dropzone"
import { DialogForm } from "@/base/components/form-dialog"
import { useDraft } from "@/base/hooks/use-draft"
import { failed } from "@/base/lib/queries"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useImportEgg } from "@/lib/queries"

/** Imports an egg from a file or a URL. */
export function EggImportDialog() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <PlusIcon />
        Import egg
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        {/* Mounted on every open, so the form starts empty. */}
        <ImportForm onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function ImportForm({ onClose }: { onClose: () => void }) {
  const { draft, set } = useDraft<{ tab: string; url: string; file: File | null }>({
    tab: "file",
    url: "",
    file: null,
  })
  const navigate = useNavigate()
  const mutation = useImportEgg({
    onSuccess: (egg) => {
      toast.success(`Egg “${egg.spec.displayName}” imported`, { description: `Format ${egg.spec.source?.format}` })
      onClose()
      navigate(`/eggs/${egg.metadata.name}`)
    },
    onError: failed("import the egg"),
  })
  const ready = draft.tab === "file" ? !!draft.file : /^https?:\/\//.test(draft.url)
  return (
    <DialogForm
      title="Import egg"
      description="JSON or YAML exports of Pterodactyl and Pelican panels. Importing an egg with an existing name updates it."
      submit="Import"
      icon={<UploadIcon />}
      pending={mutation.isPending}
      disabled={!ready}
      onSubmit={() => mutation.mutate(draft.tab === "file" && draft.file ? { file: draft.file } : { url: draft.url })}
      onClose={onClose}
    >
      <Tabs value={draft.tab} onValueChange={(v) => set("tab", v)}>
        <TabsList className="w-full">
          <TabsTrigger value="file">
            <UploadIcon />
            Upload file
          </TabsTrigger>
          <TabsTrigger value="url">
            <LinkIcon />
            From URL
          </TabsTrigger>
        </TabsList>
        <TabsContent value="file" className="pt-2">
          <FileDropzone
            files={draft.file ? [draft.file] : []}
            onChange={(files) => set("file", files[0] ?? null)}
            multiple={false}
            accept={{ "application/json": [".json"], "application/yaml": [".yaml", ".yml"] }}
            hint="Pterodactyl (PTDL) or Pelican (PLCN) egg, .json or .yaml"
          />
        </TabsContent>
        <TabsContent value="url" className="pt-2">
          <TextField
            id="egg-url"
            label="Raw egg URL"
            hint="The file is downloaded by the panel backend."
            placeholder="https://raw.githubusercontent.com/pelican-eggs/minecraft/main/java/paper/egg-paper.yaml"
            value={draft.url}
            onChange={(v) => set("url", v)}
          />
        </TabsContent>
      </Tabs>
    </DialogForm>
  )
}
