import { useState } from "react"
import { UploadIcon } from "lucide-react"
import { toast } from "sonner"

import { FileDropzone } from "@/base/components/file-dropzone"
import { FormDialog } from "@/base/components/form-dialog"
import { uploadedText } from "@/base/features/files/lib/files"
import { failed, useUploadFiles } from "@/base/lib/queries"

/** Upload files into the current directory (several files at once); the dialog stays open while they upload. */
export function FileUploadDialog({ path, dir, onClose }: { path: string; dir: string; onClose: () => void }) {
  const [files, setFiles] = useState<File[]>([])
  const upload = useUploadFiles(path, {
    onSuccess: (_, { files }) => {
      toast.success(uploadedText(files))
      onClose()
    },
    onError: failed("upload the files"),
  })
  return (
    <FormDialog
      className="sm:max-w-xl"
      title="Upload files"
      description={
        <>
          Into <span className="font-medium">{dir}</span>.
        </>
      }
      submit={files.length ? `Upload (${files.length})` : "Upload"}
      icon={<UploadIcon />}
      pending={upload.isPending}
      locked={upload.isPending}
      disabled={!files.length}
      onSubmit={() => upload.mutate({ dir, files })}
      onClose={onClose}
    >
      <div className="max-h-[55vh] overflow-auto">
        <FileDropzone files={files} onChange={setFiles} />
      </div>
    </FormDialog>
  )
}
