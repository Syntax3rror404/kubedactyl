import { useSettings } from "@/base/lib/queries"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { NetworkFields, PoolField } from "@/features/servers/components/placement-fields"
import { poolValue, type SettingsCardProps } from "@/features/servers/lib/settings-draft"

/**
 * Settings page: the load balancer pool (or none); administrators also set the ports, fixed IPs,
 * the traffic policy and IPv6. Users only see it when they have a choice.
 */
export function NetworkCard({ server, draft, onChange, errors, isAdmin }: SettingsCardProps & { isAdmin: boolean }) {
  const settings = useSettings().data
  if (!isAdmin && !settings?.loadBalancerPools?.length && !settings?.allowClusterIP) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Network</CardTitle>
        <CardDescription>
          {isAdmin ? "Every port is published as TCP and UDP." : "The pool your server's address comes from."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          {isAdmin ? (
            <NetworkFields draft={draft} onChange={onChange} errors={errors} server={server} />
          ) : (
            <PoolField
              value={draft.pool}
              onChange={(pool) => onChange({ pool })}
              isAdmin={false}
              hint={
                draft.pool !== poolValue(server)
                  ? "The server gets a new address from this pool when you save."
                  : "Moving the server to another pool changes its address."
              }
            />
          )}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
