import { useState, type ReactElement, type ReactNode } from "react"
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface ConfirmDialogProps {
  trigger?: ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title: ReactNode
  description: ReactNode
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  disabled?: boolean
  onConfirm: () => void
  children?: ReactNode
}

/**
 * The confirmation before an action. Either opened by its `trigger` (a button) or controlled
 * with `open`/`onOpenChange`; then the page keeps one dialog state for all its dialogs.
 * `children` adds content between the text and the buttons (e.g. "type the name to confirm").
 * The confirm button is a `Close`, so confirming closes the dialog in both modes.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  // The page clears the target on close: the dialog shows its last open content while it animates out.
  const [last, setLast] = useState(props)
  if (props.open !== false && props !== last) setLast(props)
  const { title, description, confirmLabel, cancelLabel = "Cancel", destructive, disabled, children } = last
  // Controlled only when `open` is passed; `onOpenChange` alone just observes (e.g. to reset inputs).
  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.trigger && <AlertDialogTrigger render={props.trigger} />}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogPrimitive.Close
            render={<AlertDialogAction variant={destructive ? "destructive" : "default"} />}
            disabled={disabled}
            onClick={props.onConfirm}
          >
            {confirmLabel}
          </AlertDialogPrimitive.Close>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
