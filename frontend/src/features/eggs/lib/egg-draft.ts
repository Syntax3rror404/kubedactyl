import {
  ActivityIcon,
  LayersIcon,
  ScrollTextIcon,
  SlidersHorizontalIcon,
  VariableIcon,
  type LucideIcon,
} from "lucide-react"

import { fieldErrors } from "@/base/lib/validation"
import type { EggSpec } from "@/lib/types"

/** Validation errors from the API, keyed by field path ("variables.2.envVariable"). */
export type FieldErrors = Record<string, string>

/**
 * Change handler of the editor sections. reindexed: list entries were removed or moved, so the field errors of the
 * last save (keyed by index) no longer fit and are dropped.
 */
type SpecChange = (patch: Partial<EggSpec>, reindexed?: boolean) => void

/** What every section of the editor gets; self is the name of the saved egg (none for a new one). */
export interface SectionProps {
  spec: EggSpec
  onChange: SpecChange
  errors: FieldErrors
  self?: string
}

export type SectionId = "config" | "images" | "process" | "variables" | "install"

/** The parts of the egg editor: tabs on the edit page, steps in the wizard. */
export const sections: {
  id: SectionId
  title: string
  icon: LucideIcon
  description: string
  fields: string[]
  /** The wizard lets users skip it. */
  optional?: boolean
}[] = [
  {
    id: "config",
    title: "Configuration",
    icon: SlidersHorizontalIcon,
    description: "Name, author and how the egg is listed.",
    fields: ["displayName", "author", "description", "features", "tags", "fileDenylist"],
  },
  {
    id: "images",
    title: "Images & startup",
    icon: LayersIcon,
    description: "Runtime images, the startup commands and how the server stops.",
    fields: ["dockerImages", "startupCommands", "stop"],
  },
  {
    id: "process",
    optional: true,
    title: "Process management",
    icon: ActivityIcon,
    description: "When the server counts as running and which config files are adjusted before every start.",
    fields: ["startupDone", "stripAnsi", "configFiles"],
  },
  {
    id: "variables",
    optional: true,
    title: "Variables",
    icon: VariableIcon,
    description: "Settings users see on the Startup page, passed as environment variables.",
    fields: ["variables"],
  },
  {
    id: "install",
    optional: true,
    title: "Install script",
    icon: ScrollTextIcon,
    description: "Runs once when a server is installed or reinstalled.",
    fields: ["install"],
  },
]

/** Number of errors that belong to a section. */
export function errorCount(errors: FieldErrors, id: SectionId): number {
  const fields = sections.find((s) => s.id === id)!.fields
  return Object.keys(errors).filter((k) => fields.includes(k.split(".")[0])).length
}

/** The first error of a list field ("startupDone") or its entries ("startupDone.1"). */
export const errorsBelow = (errors: FieldErrors, field: string): string | undefined =>
  Object.entries(errors).find(([k]) => k === field || k.startsWith(`${field}.`))?.[1]

/** The first section with a field error of a failed save; the editor jumps to it. */
export function firstErrorSection(err: Error): SectionId | undefined {
  const errors = fieldErrors(err)
  return sections.find((s) => errorCount(errors, s.id) > 0)?.id
}

/** Starting point of a new egg, with Pelican's default installer image and entrypoint. */
export function emptyEggSpec(): EggSpec {
  return {
    displayName: "",
    author: "",
    description: "",
    features: [],
    tags: [],
    dockerImages: [{ name: "", image: "" }],
    startup: "",
    startupCommands: [{ name: "Default", command: "" }],
    stop: "",
    startupDone: [],
    stripAnsi: false,
    configFiles: [],
    fileDenylist: [],
    install: {
      script: "#!/bin/bash\n# Server files are in /mnt/server\ncd /mnt/server\n",
      container: "ghcr.io/pelican-eggs/installers:debian",
      entrypoint: "bash",
    },
    variables: [],
    source: { updateUrl: "" },
  }
}

/** Copy of an egg for "Duplicate": a new name and no update URL; the panel gives it a new UUID on save. */
export function duplicateSpec(spec: EggSpec): EggSpec {
  const copy: EggSpec = structuredClone(spec)
  return { ...copy, displayName: `${spec.displayName} Copy`, source: { updateUrl: "" } }
}

/** "Server Jar File" → "SERVER_JAR_FILE", the environment variable Pelican derives from a variable name. */
export function envFromName(name: string): string {
  return name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase()
}

/** Moves an item of a list up or down. */
export function move<T>(list: T[], index: number, by: -1 | 1): T[] {
  const next = [...list]
  const target = index + by
  if (target < 0 || target >= list.length) return list
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** The list with the patch applied to one item. */
export const patchAt = <T>(list: T[], index: number, patch: Partial<T>): T[] =>
  list.map((item, i) => (i === index ? { ...item, ...patch } : item))

/** The list without one item. */
export const removeAt = <T>(list: T[], index: number): T[] => list.filter((_, i) => i !== index)
