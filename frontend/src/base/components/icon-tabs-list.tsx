import type { CSSProperties, ReactNode } from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import type { LucideIcon } from "lucide-react"
import { Link } from "react-router"

import { TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

interface IconTab {
  value: string
  label: string
  icon: LucideIcon
  /** The page of the tab; without it the tab switches a panel of the same page. */
  to?: string
  /** How many entries the tab holds. */
  count?: number
  /** A small mark at the icon, e.g. a light. */
  badge?: ReactNode
}

/**
 * The tab bar of every page: over the full width, the icon above the label, all tabs of the same width. The highlight
 * glides to the chosen tab. Every tab stays visible: more than five (four with long words) take two rows until the
 * window is wide enough. Conditional tabs may be false (`isAdmin && {...}`); a single tab is no choice and shows no
 * bar. A small switch inside a card, dialog or form is a plain TabsList.
 */
export function IconTabsList({ tabs }: { tabs: (IconTab | false | undefined)[] }) {
  const shown = tabs.filter((t) => !!t)
  if (shown.length < 2) return null
  // A fifth of a phone's width holds words of up to nine letters.
  const wide = shown.some((t) => t.label.split(" ").some((word) => word.length > 9))
  const columns = shown.length > (wide ? 4 : 5) ? Math.ceil(shown.length / 2) : shown.length
  return (
    <TabsList
      variant="line"
      style={{ "--columns": columns } as CSSProperties}
      className={cn(
        "relative grid w-full items-stretch border bg-card p-1",
        "group-data-horizontal/tabs:h-auto data-[variant=line]:rounded-xl",
        "grid-cols-[repeat(var(--columns),minmax(0,1fr))] lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none",
      )}
    >
      <TabsPrimitive.Indicator
        className={cn(
          "absolute top-0 left-0 h-(--active-tab-height) w-(--active-tab-width) rounded-lg border bg-muted",
          "translate-x-(--active-tab-left) translate-y-(--active-tab-top) dark:border-input dark:bg-input/30",
          "transition-transform duration-300 motion-reduce:transition-none",
        )}
      />
      {shown.map(({ to, ...t }) => (
        <TabsTrigger
          key={t.value}
          value={t.value}
          nativeButton={!to}
          render={to ? <Link to={to} /> : undefined}
          className={cn(
            "h-auto flex-col justify-start gap-1 rounded-lg px-1 py-1.5",
            "text-center text-xs leading-tight whitespace-normal after:hidden sm:text-sm",
          )}
        >
          <span className="relative">
            <t.icon className="size-4.5" />
            {t.badge && <span className="absolute -top-1 left-full flex">{t.badge}</span>}
          </span>
          <span>
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 tabular-nums opacity-60">{t.count}</span>}
          </span>
        </TabsTrigger>
      ))}
    </TabsList>
  )
}
