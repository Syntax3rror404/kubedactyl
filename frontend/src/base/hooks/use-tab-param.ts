import { useSearchParams } from "react-router"

/**
 * The tab of a page in ?tab= (the fallback is left out of the URL). Switching keeps the other parameters (namespace,
 * view) except local ones that belong to the tab it leaves (the filters of a list, a directory); set adds parameters
 * for the new tab.
 */
export function useTabParam(fallback: string, local: string[] = []) {
  const [params, setParams] = useSearchParams()
  const tab = params.get("tab") ?? fallback
  const setTab = (t: string, set: Record<string, string> = {}) => {
    const next = new URLSearchParams(params)
    for (const key of local) next.delete(key)
    if (t === fallback) next.delete("tab")
    else next.set("tab", t)
    for (const [key, value] of Object.entries(set)) next.set(key, value)
    setParams(next, { replace: true })
  }
  return [tab, setTab] as const
}
