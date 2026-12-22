import { useEffect } from "react"
import { useNavigate } from "react-router"

/**
 * Goes to a page once `to` is set, after the component rendered with it. For what must not happen while a success
 * handler still runs: a guard would stop it, and the page of a deleted object would ask for that object once more.
 */
export function useLeaveTo(to: string) {
  const navigate = useNavigate()
  useEffect(() => {
    if (to) navigate(to)
  }, [to, navigate])
}
