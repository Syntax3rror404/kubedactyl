import { useState } from "react"
import { SaveIcon } from "lucide-react"

import { TextField } from "@/base/components/fields"
import { FormDialog } from "@/base/components/form-dialog"

/** Asks for a single name (new folder, new file, rename). */
export function FileNameDialog({
  title,
  description,
  label,
  initial = "",
  pending,
  onClose,
  onSubmit,
}: {
  title: string
  description: string
  label: string
  initial?: string
  pending?: boolean
  onClose: () => void
  onSubmit: (name: string) => void
}) {
  const [value, setValue] = useState(initial)
  const name = value.trim()
  return (
    <FormDialog
      title={title}
      description={description}
      submit="Save"
      icon={<SaveIcon />}
      pending={pending}
      disabled={!name}
      finalFocus={false}
      onSubmit={() => onSubmit(name)}
      onClose={onClose}
    >
      <TextField id="file-name" label={label} value={value} onChange={setValue} autoFocus />
    </FormDialog>
  )
}
