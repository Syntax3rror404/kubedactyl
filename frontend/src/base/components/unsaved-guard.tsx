import { useBlocker } from "react-router"

import { ConfirmDialog } from "@/base/components/confirm-dialog"
import { useBeforeUnload } from "@/base/hooks/use-before-unload"
import { useLeaveTo } from "@/base/hooks/use-leave-to"

/**
 * Asks before leaving the page (in the app or by closing the tab) while there are unsaved changes. leaveTo: where the
 * page goes once they are saved; set it in the success handler instead of navigating there, which the guard would
 * still stop.
 *
 * Usage:
 *   const [saved, setSaved] = useState("")
 *   const save = useSaveThing({ onSuccess: () => setSaved("/things") })
 *   <UnsavedGuard when={form !== initial} leaveTo={saved} />
 */
export function UnsavedGuard({ when, leaveTo = "" }: { when: boolean; leaveTo?: string }) {
  const guarding = when && !leaveTo
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => guarding && currentLocation.pathname !== nextLocation.pathname,
  )
  useBeforeUnload(guarding)
  useLeaveTo(leaveTo)
  return (
    <ConfirmDialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => !open && blocker.reset?.()}
      title="Discard your changes?"
      description="The changes are not saved yet and are lost when you leave this page."
      confirmLabel="Discard"
      cancelLabel="Keep editing"
      destructive
      onConfirm={() => blocker.proceed?.()}
    />
  )
}
