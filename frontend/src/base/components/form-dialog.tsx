import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"

interface DialogFormProps {
  title: string
  titleIcon?: ReactNode
  description: ReactNode
  submit: string
  icon?: ReactNode
  destructive?: boolean
  pending?: boolean
  disabled?: boolean
  /** Refuses to close now, e.g. while an upload runs that would be lost. */
  locked?: boolean
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}

/**
 * A dialog with a form: title, description, the fields as children, Cancel and the submit button (with icon while
 * nothing is pending). className sets another width. finalFocus={false} leaves the focus alone on closing: the next
 * dialog may open right away, and returning the focus to the trigger would count as a click outside and close it.
 */
export function FormDialog({
  className = "sm:max-w-md",
  finalFocus,
  ...form
}: DialogFormProps & { className?: string; finalFocus?: false }) {
  return (
    <Dialog open onOpenChange={(o) => !o && !form.locked && form.onClose()}>
      <DialogContent className={className} finalFocus={finalFocus} showCloseButton={!form.locked}>
        <DialogForm {...form} />
      </DialogContent>
    </Dialog>
  )
}

/** The form of FormDialog alone, for a dialog that stays mounted and opens and closes with its animation. */
export function DialogForm({
  title,
  titleIcon,
  description,
  submit,
  icon,
  destructive,
  pending,
  disabled,
  locked,
  onSubmit,
  onClose,
  children,
}: DialogFormProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!disabled && !pending) onSubmit()
      }}
    >
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 [&>svg]:size-5">
          {titleIcon}
          {title}
        </DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <FieldGroup className="py-4">{children}</FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={locked} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={pending || disabled}>
          {pending ? <Spinner /> : icon}
          {submit}
        </Button>
      </DialogFooter>
    </form>
  )
}
