import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { useConsole } from "@/features/servers/hooks/use-console"
import type { Egg, GameServer } from "@/lib/types"

/** What every egg feature gets: the server and its console, whether it is active or running and who is looking. */
export interface FeatureProps {
  server: GameServer
  egg: Egg
  subscribe: ReturnType<typeof useConsole>["subscribe"]
  active: boolean
  running: boolean
  isAdmin: boolean
}

/**
 * Dialog of an egg feature: closing it dismisses the matched console line. The dialog stays open while the confirm
 * request runs; `action` replaces the button (a link, for example). Without both it only explains (Close).
 */
export function FeaturePrompt({
  open,
  onClose,
  title,
  description,
  children,
  confirm,
  action,
}: {
  open: boolean
  onClose: () => void
  title: string
  description: React.ReactNode
  /** Fields between the description and the buttons. */
  children?: React.ReactNode
  /** Omitted when the user cannot fix it. */
  confirm?: { label: string; pending: boolean; onConfirm: () => void }
  action?: React.ReactNode
}) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription render={<div className="space-y-2" />}>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>{confirm || action ? "Cancel" : "Close"}</AlertDialogCancel>
          {confirm && (
            <AlertDialogAction disabled={confirm.pending} onClick={confirm.onConfirm}>
              {confirm.label}
            </AlertDialogAction>
          )}
          {action}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
