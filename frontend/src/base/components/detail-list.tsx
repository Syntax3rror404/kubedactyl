import { cn } from "@/lib/utils"

/** Key/value rows of a card (label left, value right); long values wrap. */
export function DetailList({ rows, className }: { rows: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm", className)}>
      {rows.map(([label, value], i) => (
        // Labels can repeat (two default routes).
        <div key={i} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 wrap-break-word text-right">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
