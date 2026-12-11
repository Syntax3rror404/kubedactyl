import { useLocation } from "react-router"

/**
 * The open page for the navigation, without a trailing slash ("/k8s/" is "/k8s"), and at(to): whether the page is to
 * or below it.
 */
export function useNavPath() {
  const pathname = useLocation().pathname.replace(/(.)\/+$/, "$1")
  return { pathname, at: (to: string) => pathname === to || pathname.startsWith(`${to}/`) }
}
