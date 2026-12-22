import { ExternalLinkIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { FeaturePrompt, type FeatureProps } from "@/features/servers/egg-features/feature-prompt"
import { useConsoleMatch } from "@/features/servers/egg-features/use-console-match"

// The device login URL printed by the Hytale downloader.
const hytalePattern = [/https:\/\/oauth\.accounts\.hytale\.com\/oauth2\/device\/verify\?user_code=\S+/i]

/** Egg feature "hytale_oauth": the Hytale downloader waits for a device login. */
export function HytaleLoginPrompt({ server, subscribe, running }: FeatureProps) {
  const { line, open, dismiss } = useConsoleMatch(server.metadata.name, subscribe, hytalePattern, running)
  const url = line?.match(hytalePattern[0])?.[0]
  return (
    <FeaturePrompt
      open={open && !!url}
      onClose={dismiss}
      title="Authentication required"
      description="Log in with your Hytale account so the server can download or update its files."
      action={
        <a href={url} target="_blank" rel="noopener noreferrer" onClick={dismiss} className={buttonVariants()}>
          <ExternalLinkIcon />
          Log in
        </a>
      }
    />
  )
}
