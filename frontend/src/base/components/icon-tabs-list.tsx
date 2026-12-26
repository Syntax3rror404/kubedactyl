import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import type { LucideIcon } from "lucide-react"

import { TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

/**
 * A tab bar over the full width with the icon above the label, for the few areas of a whole page (settings). Every
 * tab gets the same width, so all of them stay visible on phones: at most five, with short labels. The highlight
 * glides to the chosen tab. Pages with more tabs use ScrollableTabsList.
 */
export function IconTabsList({ tabs }: { tabs: { value: string; label: string; icon: LucideIcon }[] }) {
  return (
    <TabsList
      variant="line"
      className={cn(
        "relative grid w-full auto-cols-fr grid-flow-col items-stretch border bg-card p-1.5",
        "group-data-horizontal/tabs:h-auto data-[variant=line]:rounded-2xl",
      )}
    >
      <TabsPrimitive.Indicator
        className={cn(
          "absolute inset-y-1.5 left-0 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-xl border",
          "bg-muted transition-transform duration-300 motion-reduce:transition-none dark:border-input dark:bg-input/30",
        )}
      />
      {tabs.map((t) => (
        <TabsTrigger
          key={t.value}
          value={t.value}
          className={cn(
            "h-auto flex-col justify-start rounded-xl px-1 py-2.5",
            "text-xs leading-tight whitespace-normal after:hidden sm:text-sm",
          )}
        >
          <t.icon className="size-5" />
          {t.label}
        </TabsTrigger>
      ))}
    </TabsList>
  )
}
