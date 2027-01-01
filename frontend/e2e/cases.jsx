// Render the real forms with local data. The driver can delay the API response or simulate a background refresh.
import { useEffect, useState } from "react"
import { createMemoryRouter, Outlet, RouterProvider } from "react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { AuthContext } from "@/base/hooks/use-auth"
import { FileEditorDialog } from "@/base/features/files/components/file-editor-dialog"
import { FilesSessionGate } from "@/base/features/files/components/files-session-gate"
import { PanelSettingsPage } from "@/base/features/settings/settings-page"
import { useFilesSession } from "@/base/lib/queries"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DashboardPage } from "@/features/dashboard/dashboard-page"
import { useConsole } from "@/features/servers/hooks/use-console"
import { ScheduleList } from "@/features/servers/components/schedule-list"
import { StartupPage } from "@/features/servers/startup-page"
import { keys } from "@/lib/queries/keys"

const scenario = location.hash.slice(1)
const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })
const hold = () =>
  new Promise((resolve) => {
    window.finish = () => {
      window.finish = null
      resolve()
    }
  })
let settings = { brandName: "", resourceVersion: "1", storageClasses: ["data"] }
let text = ""
window.writes = []
window.opens = []
window.removeSchedule = () => client.setQueryData(keys.schedules("web"), { items: [], timeZone: "UTC", generation: 2 })
window.fetch = async (url, { method, body }) => {
  const { pathname, searchParams } = new URL(url, location.href)
  if (pathname.endsWith("/stats")) {
    window.stats.push(pathname.split("/")[3])
    return Response.json({ cpuMillis: 100 })
  }
  switch (pathname) {
    case "/api/servers":
      window.summary = searchParams.get("summary")
      return Response.json({
        items: Array.from({ length: 24 }, (_, i) => ({
          metadata: { name: "node-" + i, uid: "uid-" + i },
          spec: {
            image: "v1",
            ports: [25565],
            eggRef: "egg",
            resources: { memoryMiB: 512, diskMiB: 1024 },
            storageClass: "fast",
          },
          status:
            i === 1
              ? { phase: "Offline", storageClass: "fast", migration: { step: "Switching" } }
              : { phase: "Running" },
        })),
      })
    case "/api/settings":
      if (method === "PUT") {
        const draft = JSON.parse(body)
        window.writes.push(draft)
        if (scenario === "conflict") {
          settings = { ...settings, brandName: "Elsewhere", resourceVersion: "2" }
          return Response.json({ error: "Settings changed" }, { status: 409 })
        }
        await hold()
        settings = { ...draft, resourceVersion: String(Number(settings.resourceVersion) + 1) }
      }
      return Response.json(settings)
    case "/api/versions":
      return Response.json({ go: "go1", modules: [] })
    case "/api/upgrade":
      return Response.json({ jobs: [], newer: [], current: "1" })
    case "/api/egg-library":
      return Response.json({ repositories: [] })
    case "/api/files/contents":
      return new Response(text)
    case "/api/files/write":
      window.writes.push(body)
      await hold()
      text = body
      return new Response(null, { status: 204 })
    case "/api/files/session":
      window.opens.push(method)
      if (window.opens.length === 1) return Response.json({ error: "Unavailable" }, { status: 503 })
      return Response.json({ ready: true })
    case "/api/servers/web/schedules":
      if (method === "PUT") window.writes.push(body)
      return Response.json({
        generation: 1,
        timeZone: "UTC",
        items: [{ name: "Night", cron: "0 1 * * *", enabled: true, tasks: [{ action: "restart" }] }],
      })
    default:
      return Response.json({ items: [] })
  }
}

function Session() {
  const files = useFilesSession("/files")
  return <FilesSessionGate files={files}>Files available</FilesSessionGate>
}

function Server() {
  const [server, setServer] = useState({
    metadata: { name: "web", generation: 1 },
    spec: { image: "v1", startup: "run", ports: [25565], resources: { memoryMiB: 1024 } },
  })
  useEffect(() => {
    window.poll = (image) =>
      setServer((s) => ({
        ...s,
        metadata: { ...s.metadata, generation: s.metadata.generation + 1 },
        spec: { ...s.spec, image },
      }))
    return () => {
      delete window.poll
    }
  }, [])
  return <Outlet context={{ server }} />
}

window.stats = []
if (scenario === "console") {
  window.sockets = []
  window.WebSocket = class {
    constructor() {
      window.sockets.push(this)
    }
    close() {}
    line(value) {
      this.onmessage({ data: JSON.stringify({ event: "console output", args: [value] }) })
    }
  }
}

function ConsoleHarness() {
  const [name, setName] = useState("first")
  const { connected, subscribe } = useConsole(name)
  useEffect(() => {
    window.replay = () => {
      const lines = []
      const stop = subscribe(
        (ev) => lines.push(ev.args[0]),
        () => {},
      )
      stop()
      return lines
    }
    return () => {
      delete window.replay
    }
  }, [subscribe])
  return (
    <button onClick={() => setName("second")}>
      {name} {connected ? "online" : "offline"}
    </button>
  )
}

const pages = {
  console: <ConsoleHarness />,
  dashboard: <DashboardPage />,
  settings: <PanelSettingsPage />,
  conflict: <PanelSettingsPage />,
  session: <Session />,
  file: <FileEditorDialog path="/files" file="/test.txt" onClose={() => {}} />,
  schedules: <ScheduleList server="web" kind="schedule" />,
  startup: <StartupPage />,
}
const router = createMemoryRouter([
  { path: "/", element: <Server />, children: [{ index: true, element: pages[scenario] }] },
])

/** Mount an application route with the providers shared by the pages under test. */
export function TestApp() {
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <AuthContext.Provider value={{ user: { username: "test" }, isAdmin: true }}>
          <RouterProvider router={router} />
        </AuthContext.Provider>
      </TooltipProvider>
    </QueryClientProvider>
  )
}
