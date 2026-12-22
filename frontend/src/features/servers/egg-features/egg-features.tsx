import { useAuth } from "@/base/hooks/use-auth"
import { PidLimitNotice, SteamDiskSpaceNotice } from "@/features/servers/egg-features/console-notices"
import { EulaPrompt } from "@/features/servers/egg-features/eula-prompt"
import type { FeatureProps } from "@/features/servers/egg-features/feature-prompt"
import { GslTokenPrompt } from "@/features/servers/egg-features/gsl-token-prompt"
import { HytaleLoginPrompt } from "@/features/servers/egg-features/hytale-login-prompt"
import { JavaVersionPrompt } from "@/features/servers/egg-features/java-version-prompt"
import { supportedFeatures, type EggFeature } from "@/features/servers/lib/egg-features"
import { activePhases, phaseOf } from "@/lib/format"

// One dialog or notice per supported feature (the list in lib/egg-features.ts).
const components: Record<EggFeature, React.ComponentType<FeatureProps>> = {
  eula: EulaPrompt,
  java_version: JavaVersionPrompt,
  pid_limit: PidLimitNotice,
  steam_disk_space: SteamDiskSpaceNotice,
  gsl_token: GslTokenPrompt,
  hytale_oauth: HytaleLoginPrompt,
}

/**
 * Dialogs for the egg features. They react to console output while the server is not running (a crashed start, a
 * failed update); a dialog the user closed stays closed during this visit (useConsoleMatch).
 */
export function EggFeatures({ server, egg, subscribe }: Pick<FeatureProps, "server" | "egg" | "subscribe">) {
  const { isAdmin } = useAuth()
  const features = new Set((egg.spec.features ?? []).map((f) => f.toLowerCase()))
  const phase = phaseOf(server)
  const props = { server, egg, subscribe, active: activePhases.includes(phase), running: phase === "Running", isAdmin }
  return supportedFeatures
    .filter((f) => features.has(f))
    .map((f) => {
      const Feature = components[f]
      return <Feature key={f} {...props} />
    })
}
