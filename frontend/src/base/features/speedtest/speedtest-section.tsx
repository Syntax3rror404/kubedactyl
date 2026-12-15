import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, GaugeIcon } from "lucide-react"

import { Callout } from "@/base/components/callout"
import { SpeedGauge, SpeedPath } from "@/base/features/speedtest/speedtest-gauge"
import { useAuth } from "@/base/hooks/use-auth"
import { formatMbps, formatMs, plural } from "@/base/lib/format"
import { failed, useBrowserSpeedtest, useSpeedtest, useStartSpeedtest, type SpeedtestLive } from "@/base/lib/queries"
import type { SpeedtestNodeResult, SpeedtestOutcome, SpeedtestResult, SpeedtestRun } from "@/base/lib/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

const steps = { latency: "Latency", down: "Download", up: "Upload" }

/** Speed test (admins): this browser to the panel, then every node to the next one and to the internet server. */
export function SpeedtestSection() {
  const { isAdmin } = useAuth()
  return isAdmin ? <Speedtest /> : null
}

/**
 * A section like the others of the page (heading outside, run button next to it) with a card: a gauge with the link
 * measured now and its path, then per kind (cluster, internet) only the worst node, the average and the best node;
 * every node is in a folded list, so the card stays small with many nodes.
 */
function Speedtest() {
  const run = useSpeedtest()
  const start = useStartSpeedtest({ onError: failed("start the speed test") })
  const browser = useBrowserSpeedtest({
    onError: failed("measure this browser"),
    onSettled: (result) => start.mutate(result),
  })
  const running = browser.isPending || start.isPending || !!run.data?.running
  const nodes = run.data?.nodes ?? []
  const now = measuredNow(browser.live, run.data)
  // The run keeps the browser's result, so it shows after a reload too; a run without one rests on the internet.
  const measured = browser.data ?? run.data?.browser ?? undefined
  const internet = average(nodes, (n) => n.internet)
  const rest = measured
    ? { mbps: measured.downloadMbps, label: "This browser" }
    : { mbps: internet?.downloadMbps ?? 0, label: "Internet average" }
  const server = run.data?.server && new URL(run.data.server).host

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Speed test</h2>
        <Button variant="outline" disabled={running} onClick={() => browser.mutate()}>
          {running ? <Spinner /> : <GaugeIcon />}
          Run
        </Button>
      </div>
      <Card>
        <CardContent className="space-y-6 text-sm">
          {run.data?.error && <Callout tone="danger">{sentence(run.data.error)}</Callout>}
          {(now || measured || nodes.length > 0) && (
            <div className="grid gap-8 md:grid-cols-[16rem_1fr] md:items-center">
              <div className="space-y-4">
                <SpeedGauge mbps={now?.mbps ?? rest.mbps} label={now?.label ?? rest.label} detail={now?.detail} />
                {browser.isPending ? <BrowserFigures /> : measured && <BrowserFigures result={measured} />}
              </div>
              <div className="space-y-4">
                {now && <SpeedPath {...now.path} />}
                {nodes.some((n) => n.peer) && <Summary title="Cluster" nodes={nodes} pick={(n) => n.cluster} />}
                {nodes.length > 0 && <Summary title="Internet" via={server} nodes={nodes} pick={(n) => n.internet} />}
              </div>
            </div>
          )}
          {nodes.length > 0 && <NodeList nodes={nodes} running={!!run.data?.running} />}
          {!now && !measured && !running && !run.data?.error && nodes.length === 0 && (
            <p className="text-muted-foreground">Not run yet.</p>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

/** What the gauge and the path show: the browser while it measures, else the link of the node test, if any. */
function measuredNow(live: SpeedtestLive | undefined, run: SpeedtestRun | undefined) {
  if (live) {
    const path = { from: "This browser", to: "Panel", kind: "browser" } as const
    return { mbps: live.mbps, label: "This browser to the panel", detail: steps[live.step], path }
  }
  const current = run?.current
  if (!current) return undefined
  const nodes = run.nodes
  const peer = nodes.find((n) => n.node === current.node)?.peer ?? ""
  const internet = current.target === "internet"
  const links = nodes.reduce((sum, n) => sum + (n.peer ? 2 : 1), 0)
  const done = nodes.reduce((sum, n) => sum + [n.cluster, n.internet].filter(finished).length, 0)
  return {
    mbps: current.mbps,
    label: `${current.node} to ${internet ? "the internet" : peer}`,
    detail: `${steps[current.step]} · ${done + 1} of ${links}`,
    path: { from: current.node, to: internet ? "Internet" : peer, kind: current.target },
  }
}

const finished = (o: SpeedtestOutcome) => !!(o.result || o.error)

/** The four figures of this browser; "…" until the browser is measured. */
function BrowserFigures({ result }: { result?: SpeedtestResult }) {
  const figures = [
    ["Down", result && formatMbps(result.downloadMbps)],
    ["Up", result && formatMbps(result.uploadMbps)],
    ["Latency", result && formatMs(result.latencyMs)],
    ["Jitter", result && formatMs(result.jitterMs)],
  ]
  return (
    <div className="grid grid-cols-2 gap-2 text-center text-xs">
      {figures.map(([name, value]) => (
        <div key={name} className={cn("rounded-lg border p-2", !value && "opacity-50")}>
          <div className="text-muted-foreground">{name}</div>
          <div className="font-medium whitespace-nowrap tabular-nums">{value ?? "…"}</div>
        </div>
      ))}
    </div>
  )
}

/**
 * The worst node, the average and the best node of one kind among the nodes measured so far; a node that could not
 * measure is the worst.
 */
function Summary({
  title,
  via,
  nodes,
  pick,
}: {
  title: string
  /** The server measured against, next to the title. */
  via?: string
  nodes: SpeedtestNodeResult[]
  pick: (n: SpeedtestNodeResult) => SpeedtestOutcome
}) {
  const reached = nodes.filter((n) => pick(n).result).sort((a, b) => down(pick(a)) - down(pick(b)))
  const lost = nodes.find((n) => pick(n).error)
  const worst = lost ?? reached[0]
  const best = reached.at(-1)
  const mean = average(nodes, pick)
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium tracking-wide text-muted-foreground">
        <span className="uppercase">{title}</span>
        {via && <span className="font-normal tracking-normal"> via {via}</span>}
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        <Tile label="Worst" tone="bg-warning" node={worst?.node} outcome={worst && pick(worst)} />
        <Tile label="Average" node={mean && plural(reached.length, "node")} outcome={mean && { result: mean }} />
        <Tile label="Best" tone="bg-success" node={best?.node} outcome={best && pick(best)} />
      </div>
    </div>
  )
}

const down = (o: SpeedtestOutcome) => o.result?.downloadMbps ?? 0

/** The mean of every value over the nodes with a result of one kind; undefined while none has one. */
function average(nodes: SpeedtestNodeResult[], pick: (n: SpeedtestNodeResult) => SpeedtestOutcome) {
  const results = nodes.flatMap((n) => pick(n).result ?? [])
  if (results.length === 0) return undefined
  const mean = (key: keyof SpeedtestResult) => results.reduce((sum, r) => sum + r[key], 0) / results.length
  return {
    downloadMbps: mean("downloadMbps"),
    uploadMbps: mean("uploadMbps"),
    latencyMs: mean("latencyMs"),
    jitterMs: mean("jitterMs"),
  }
}

/** One figure of the summary: the download big, the rest small; "…" until a node has measured. */
function Tile({
  label,
  tone,
  node,
  outcome,
}: {
  label: string
  tone?: string
  node?: string
  outcome?: SpeedtestOutcome
}) {
  const r = outcome?.result
  return (
    <div className="min-w-0 rounded-lg border p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {tone && <span className={cn("size-2 shrink-0 rounded-full", tone)} />}
        {label}
        <span className="ml-auto truncate">{node}</span>
      </div>
      {r ? (
        <div className="tabular-nums">
          <p className="mt-1 text-lg font-semibold">↓ {formatMbps(r.downloadMbps)}</p>
          <p className="truncate text-xs text-muted-foreground">
            ↑ {formatMbps(r.uploadMbps)} · {formatMs(r.latencyMs)} · jitter {formatMs(r.jitterMs)}
          </p>
        </div>
      ) : outcome?.error ? (
        <p className="mt-1 truncate font-semibold text-destructive" title={outcome.error}>
          {sentence(outcome.error)}
        </p>
      ) : (
        <p className="mt-1 text-lg text-muted-foreground">…</p>
      )}
    </div>
  )
}

/** Every node with both of its links, folded away. */
function NodeList({ nodes, running }: { nodes: SpeedtestNodeResult[]; running: boolean }) {
  return (
    <Collapsible className="rounded-lg border">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 px-3 py-2 text-muted-foreground hover:text-foreground">
        All {nodes.length} nodes
        <ChevronDownIcon className="ml-auto size-4 transition-transform group-data-panel-open:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 border-t p-3">
        {nodes.map((n) => (
          <Row key={n.node} name={n.node} peer={n.peer}>
            {n.peer && <Measured label="Cluster" outcome={n.cluster} running={running} />}
            <Measured label="Internet" outcome={n.internet} running={running} />
          </Row>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

function Row({ name, peer, children }: { name: string; peer?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t pt-3 first:border-t-0 first:pt-0 sm:grid-cols-[12rem_1fr]">
      <div className="truncate font-medium">
        {name}
        {peer && <span className="font-normal text-muted-foreground"> to {peer}</span>}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  )
}

/** One measurement: download, upload and latency; a spinner while it is still to come. */
function Measured({ label, outcome, running }: { label: string; outcome?: SpeedtestOutcome; running: boolean }) {
  const r = outcome?.result
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
      <span className="w-14 text-muted-foreground">{label}</span>
      {r ? (
        <>
          <span className="inline-flex items-center gap-1">
            <ArrowDownIcon className="size-3.5 text-muted-foreground" aria-label="Download" />
            {formatMbps(r.downloadMbps)}
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowUpIcon className="size-3.5 text-muted-foreground" aria-label="Upload" />
            {formatMbps(r.uploadMbps)}
          </span>
          <span className="text-muted-foreground">
            {formatMs(r.latencyMs)} · jitter {formatMs(r.jitterMs)}
          </span>
        </>
      ) : outcome?.error ? (
        <span className="min-w-0 break-words text-destructive">{sentence(outcome.error)}</span>
      ) : (
        running && <Spinner />
      )}
    </div>
  )
}

/** Backend errors start lowercase (Go style); shown on their own they start uppercase. */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
