import { useMemo, useState } from "react"

// JSON with sorted object keys, so the order in which fields were set does not make a form dirty.
const canonical = (value: unknown) =>
  JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  )

/**
 * State of a form as one object: `draft` holds the values, `set("name", value)` changes one, `patch({ … })` several,
 * `dirty` tells whether anything differs from `initial`, `reset()` goes back to it. Pass a memoized `initial`
 * (e.g. `useMemo(() => toDraft(saved), [saved])`), so it is not serialized again on every keystroke.
 */
export function useDraft<T extends object>(initial: T) {
  const [draft, setDraft] = useState(initial)
  const saved = useMemo(() => canonical(initial), [initial])
  const set = <K extends keyof T>(key: K, value: T[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const patch = (changes: Partial<T>) => setDraft((d) => ({ ...d, ...changes }))
  const dirty = canonical(draft) !== saved
  return { draft, set, patch, setDraft, dirty, reset: () => setDraft(initial) }
}

/**
 * A form backed by a query. Clean forms follow the latest result, a dirty form keeps the version it started on.
 * Pass accept to the individual mutation's success handler so it captures the submitted draft. Fields changed
 * while saving stay in the form, the others take their confirmed values (including defaults and cleared secrets).
 */
export function useStoredDraft<T extends object>(initial: T, saving: boolean) {
  const [base, setBase] = useState(initial)
  const form = useDraft(base)
  const changed = useMemo(() => base !== initial && canonical(base) !== canonical(initial), [base, initial])
  const reset = () => {
    setBase(initial)
    form.setDraft(initial)
  }
  if (changed && !form.dirty && !saving) reset()

  const accept = (saved: T) => {
    setBase(saved)
    form.setDraft((current) => {
      if (current === form.draft) return saved
      const next = { ...saved }
      for (const key of Object.keys(current) as (keyof T)[]) {
        if (current[key] !== form.draft[key]) next[key] = current[key]
      }
      return next
    })
  }
  return { ...form, base, stale: changed && form.dirty && !saving, reset, accept }
}
