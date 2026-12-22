import { baseKeys } from "@/base/lib/queries/keys"

/**
 * React Query cache keys: the base ones and this app's. refresh() matches a key exactly, so reloading a list never
 * reloads the details below it (stats, jobs, diagnostics); refreshAll() reloads a group (keys.allFiles).
 */
export const keys = {
  ...baseKeys,
  cluster: ["cluster"] as const,
  clusterNodes: ["cluster", "nodes"] as const,
  clusterIdentity: ["cluster", "identity"] as const,
  clusterHealth: ["cluster", "health"] as const,
  storageClasses: ["settings", "storage-classes"] as const,
  pools: ["settings", "pools"] as const,
  eggs: ["eggs"] as const,
  egg: (name: string) => ["eggs", name] as const,
  eggExport: (name: string, format: string) => ["eggs", name, "export", format] as const,
  library: ["egg-library"] as const,
  libraryEgg: (repository: string, path: string) => ["egg-library", repository, path] as const,
  libraryRepository: (url: string) => ["egg-library", "repository", url] as const,
  servers: ["servers"] as const,
  server: (server: string) => ["servers", server] as const,
  serverStats: (server: string) => ["servers", server, "stats"] as const,
  serverDiagnostics: (server: string) => ["servers", server, "diagnostics"] as const,
  schedules: (server: string) => ["servers", server, "schedules"] as const,
  backups: (server: string) => ["servers", server, "backups"] as const,
  jobs: (server: string) => ["servers", server, "jobs"] as const,
}
