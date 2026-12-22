import { cn } from "@/lib/utils"

/** A dashed chip that inserts a suggested value. */
export function SuggestionChip({
  onClick,
  mono,
  children,
}: {
  onClick: () => void
  mono?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md border border-dashed px-1.5 py-0.5 text-[11px] text-muted-foreground hover:border-solid hover:text-foreground",
        mono && "font-mono",
      )}
    >
      {children}
    </button>
  )
}
