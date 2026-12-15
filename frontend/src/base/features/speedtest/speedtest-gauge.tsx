import { CloudIcon, MonitorIcon, ServerIcon } from "lucide-react"
import { motion, useSpring, useTransform } from "motion/react"
import { useEffect, useId } from "react"

import { BRAND_FROM, BRAND_TO } from "@/app/config"
import { formatMbps } from "@/base/lib/format"
import { cn } from "@/lib/utils"

// A 240 degree arc; pathLength 1 makes the fill a fraction.
const ARC = "M 20 110 A 80 80 0 1 1 180 110"

// The gauge fills on a log scale up to 10 Gbit/s, so 50 Mbit/s and 10 Gbit/s both show.
const fill = (mbps: number) => Math.min(1, Math.log10(Math.max(mbps, 1)) / 4)

const slow = { type: "spring", stiffness: 60, damping: 18 } as const

/** The rate measured now on a gauge in the brand colors, with its number counting along and what it measures. */
export function SpeedGauge({ mbps, label, detail }: { mbps: number; label: string; detail?: string }) {
  const id = useId()
  const value = useSpring(mbps, slow)
  const text = useTransform(value, formatMbps)
  // The dash is the filled part of the arc (pathLength 1); a gap longer than the arc keeps it from repeating.
  const dash = useTransform(value, (v) => `${fill(v)} 2`)
  useEffect(() => value.set(mbps), [value, mbps])
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <svg viewBox="0 0 200 130" className="w-full max-w-64" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" x2="1">
            <stop offset="0" stopColor={BRAND_FROM} />
            <stop offset="1" stopColor={BRAND_TO} />
          </linearGradient>
        </defs>
        <path d={ARC} fill="none" className="text-muted" stroke="currentColor" strokeWidth="12" strokeLinecap="round" />
        <motion.path
          d={ARC}
          pathLength={1}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="12"
          strokeLinecap="round"
          style={{ strokeDasharray: dash }}
        />
      </svg>
      <motion.p className="-mt-14 text-2xl font-semibold tabular-nums">{text}</motion.p>
      <p className="mt-2 truncate text-muted-foreground">{label}</p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
  )
}

/**
 * The link measured now as a path: the browser to the panel, a node to its peer or to the internet server; a dot runs
 * along the line between them.
 */
export function SpeedPath({ from, to, kind }: { from: string; to: string; kind: "browser" | "cluster" | "internet" }) {
  return (
    <motion.div key={from + to} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
      <Station icon={kind === "browser" ? MonitorIcon : ServerIcon} name={from} active />
      <span className="relative h-px min-w-8 flex-1 bg-border">
        <motion.span
          className="absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full"
          style={{ background: BRAND_FROM }}
          animate={{ left: ["0%", "100%"] }}
          transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
        />
      </span>
      <Station icon={kind === "internet" ? CloudIcon : ServerIcon} name={to} />
    </motion.div>
  )
}

/** One end of the path; the one that measures shows the brand colors. */
function Station({ icon: Icon, name, active }: { icon: typeof ServerIcon; name: string; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-2 rounded-full border px-3 py-1.5 font-medium",
        active ? "border-transparent text-white" : "text-muted-foreground",
      )}
      style={active ? { backgroundImage: `linear-gradient(to right, ${BRAND_FROM}, ${BRAND_TO})` } : undefined}
    >
      <Icon className="size-4 shrink-0" />
      <span className="truncate">{name}</span>
    </span>
  )
}
