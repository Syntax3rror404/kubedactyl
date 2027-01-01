import { PlayIcon, RotateCwIcon, SkullIcon, SquareIcon } from "lucide-react"

import { useAuth } from "@/base/hooks/use-auth"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { powerFeedback } from "@/features/servers/lib/feedback"
import { activePhases, isMigrating, isRemoving, phaseOf, serverAccess, stoppedPhases } from "@/lib/format"
import { useSendPower } from "@/lib/queries"
import type { GameServer, PowerSignal } from "@/lib/types"

/**
 * Start, restart, stop and kill buttons (enabled according to the phase and the suspension, all off during removal);
 * none for a subuser who may only view the server.
 */
export function PowerControls({ server, size = "default" }: { server: GameServer; size?: "default" | "sm" }) {
  const { user } = useAuth()
  const power = useSendPower(server.metadata.name, powerFeedback)
  const phase = phaseOf(server)
  const blocked = power.isPending || isRemoving(server)
  const running = phase === "Running" || phase === "Starting"
  const suspended = !!server.spec.suspended
  const mayStart = !suspended && !isMigrating(server)
  const canStart = mayStart && stoppedPhases.includes(phase)
  const canStop = running
  const canKill = activePhases.includes(phase)
  if (serverAccess(server, user) === "view") return null

  const btn = (
    signal: PowerSignal,
    label: string,
    icon: React.ReactNode,
    enabled: boolean,
    variant: "default" | "outline" | "destructive" | "secondary",
  ) => (
    <Tooltip>
      <TooltipTrigger render={<span />}>
        <Button
          size={size === "sm" ? "icon-sm" : "sm"}
          variant={variant}
          aria-label={label}
          disabled={!enabled || blocked}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            power.mutate(signal)
          }}
        >
          {icon}
          {size !== "sm" && <span>{label}</span>}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )

  return (
    <div className="flex items-center gap-1.5">
      {btn("start", "Start", <PlayIcon />, canStart, "default")}
      {btn("restart", "Restart", <RotateCwIcon />, running && mayStart, "outline")}
      {btn("stop", "Stop", <SquareIcon />, canStop, "outline")}
      {btn("kill", "Kill", <SkullIcon />, canKill, "destructive")}
    </div>
  )
}
