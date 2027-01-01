import { Callout } from "@/base/components/callout"
import { Button } from "@/components/ui/button"

/** A changed server can be reloaded after the user has copied any edits worth keeping. */
export function ServerDraftWarning({ onDiscard }: { onDiscard: () => void }) {
  return (
    <Callout
      tone="warning"
      className="col-span-full"
      action={
        <Button type="button" size="sm" variant="outline" onClick={onDiscard}>
          Discard and reload
        </Button>
      }
    >
      The server configuration changed elsewhere. Copy any edits you want to keep before reloading.
    </Callout>
  )
}
