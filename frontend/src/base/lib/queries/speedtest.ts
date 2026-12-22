// Data of the speedtest (backend/base/speedtest): the node test of the cluster and the measurement of this browser
// against the panel, which works like the one of the pods (latency, then download, then upload).

import { useQuery } from "@tanstack/react-query"
import { useState } from "react"

import { clusterApi } from "@/app/config"
import { ApiError, request } from "@/base/lib/api"
import { baseKeys } from "@/base/lib/queries/keys"
import { useApiMutation, type MutationCallbacks } from "@/base/lib/queries/mutation"
import type { SpeedtestCurrent, SpeedtestResult, SpeedtestRun } from "@/base/lib/types"

/** The step of the browser measurement that runs now and its rate so far, like Current of a node. */
export type SpeedtestLive = Pick<SpeedtestCurrent, "step" | "mbps">

// The same as the backend: how long each direction is measured, the largest piece, the pings.
const PHASE_MS = 4000
const MAX_CHUNK = 8_000_000
const PINGS = 10
// Only here: how many pieces move at the same time, and the first piece, small so slow lines finish all of them soon.
// The pods move one piece at a time, public servers refuse that many requests at once.
const LANES = 16
const FIRST_CHUNK = 100_000

let random: Uint8Array<ArrayBuffer> | undefined

/** The bytes every upload is cut from: random, so no proxy on the way can compress them. */
function chunk(): Uint8Array<ArrayBuffer> {
  if (!random) {
    random = new Uint8Array(MAX_CHUNK)
    // getRandomValues fills at most 64 KiB per call.
    for (let i = 0; i < MAX_CHUNK; i += 65536) crypto.getRandomValues(random.subarray(i, i + 65536))
  }
  return random
}

/** Downloads (n bytes) or uploads (n bytes) one piece. */
async function transfer(direction: "down" | "up", n: number) {
  const up = direction === "up"
  const res = await fetch(`/api${clusterApi}/speedtest/${up ? "__up" : `__down?bytes=${n}`}`, {
    method: up ? "POST" : "GET",
    body: up ? chunk().subarray(0, n) : undefined,
    cache: "no-store",
  })
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`)
  await res.arrayBuffer()
}

/**
 * Latency and jitter in ms from a few empty downloads, leaving out the first, which also opens the connection: the
 * median round trip and the mean change from one round trip to the next.
 */
async function ping() {
  const times: number[] = []
  for (let i = 0; i <= PINGS; i++) {
    const start = performance.now()
    await transfer("down", 0)
    if (i > 0) times.push(performance.now() - start)
  }
  const jitterMs = times.slice(1).reduce((sum, t, i) => sum + Math.abs(t - times[i]), 0) / (times.length - 1)
  const latencyMs = [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]
  return { latencyMs, jitterMs }
}

/**
 * Mbit/s of one direction, passing the rate so far to live eight times a phase at most. Several lanes move pieces at
 * the same time, because a gateway limits how much of one request is on its way and a single one waits a round trip
 * after every piece. In each lane a piece is twice as big as the one before while that took under 1/16 of the phase.
 */
async function rate(direction: "down" | "up", live: (mbps: number) => void) {
  const start = performance.now()
  let moved = 0
  let told = start
  const mbps = () => (moved * 8) / ((performance.now() - start) / 1000) / 1e6
  const lane = async () => {
    for (let n = FIRST_CHUNK; performance.now() - start < PHASE_MS;) {
      const began = performance.now()
      await transfer(direction, n)
      moved += n
      if (performance.now() - began < PHASE_MS / 16) n = Math.min(2 * n, MAX_CHUNK)
      if (performance.now() - told >= PHASE_MS / 8) {
        live(mbps())
        told = performance.now()
      }
    }
  }
  await Promise.all(Array.from({ length: LANES }, lane))
  return mbps()
}

const speedtestApi = {
  /** The last node test of the cluster. */
  getRun: () => request<SpeedtestRun>("GET", `${clusterApi}/speedtest`),
  /** Starts the node test, which the panel runs in the background; the run keeps what the browser measured. */
  start: (browser?: SpeedtestResult) =>
    request<SpeedtestRun>("POST", `${clusterApi}/speedtest`, browser && { browser }),
  /** Measures this browser against the panel of the cluster; live gets the step and its rate so far. */
  measure: async (live: (now: SpeedtestLive) => void): Promise<SpeedtestResult> => {
    live({ step: "latency", mbps: 0 })
    const latency = await ping()
    const downloadMbps = await rate("down", (mbps) => live({ step: "down", mbps }))
    const uploadMbps = await rate("up", (mbps) => live({ step: "up", mbps }))
    return { ...latency, downloadMbps, uploadMbps }
  },
}

/** The last node test (admins), every second while it runs, so the rate of the current link moves. */
export const useSpeedtest = () =>
  useQuery({
    queryKey: baseKeys.speedtest,
    queryFn: speedtestApi.getRun,
    refetchInterval: (q) => (q.state.data?.running ? 1000 : false),
  })

/** Starts the node test. */
export const useStartSpeedtest = (cb?: MutationCallbacks<SpeedtestRun, SpeedtestResult | undefined>) =>
  useApiMutation(speedtestApi.start, (qc, run) => qc.setQueryData(baseKeys.speedtest, run), cb)

/** Measures this browser against the panel; the result is only kept by the mutation, live while it runs. */
export function useBrowserSpeedtest(cb?: MutationCallbacks<SpeedtestResult, void>) {
  const [live, setLive] = useState<SpeedtestLive>()
  const mutation = useApiMutation(
    () => speedtestApi.measure(setLive),
    () => {},
    cb,
  )
  return { ...mutation, live: mutation.isPending ? live : undefined }
}
