import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * The heading of a section of a page (below the page title), with its button at the end (action). A card names
 * itself with CardTitle; a group inside a card or section with GroupLabel.
 */
export function SectionHeading({
  icon,
  action,
  className,
  children,
}: {
  icon?: ReactNode
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  const heading = (
    <h2 className={cn("flex items-center gap-2 text-lg font-semibold tracking-tight [&>svg]:size-4", className)}>
      {icon}
      {children}
    </h2>
  )
  if (!action) return heading
  return (
    <div className="flex items-center justify-between gap-2">
      {heading}
      {action}
    </div>
  )
}

/** The small label above a group of items inside a card or section. */
export function GroupLabel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("text-xs font-medium tracking-wide text-muted-foreground uppercase", className)}>{children}</div>
  )
}
