import { AlertTriangleIcon } from "lucide-react"

import { SelectField, SwitchField, TextField, type FieldProps } from "@/base/components/fields"
import { useSettings } from "@/base/lib/queries"
import { Badge } from "@/components/ui/badge"
import { PortsField } from "@/features/servers/components/ports-field"
import { NO_LOAD_BALANCER, type SettingsDraft } from "@/features/servers/lib/settings-draft"
import { formatPoolUsage, isIPv6, poolUsage, serverAddress, serverIPs } from "@/lib/format"
import { usePools } from "@/lib/queries"
import type { GameServer, TrafficPolicy } from "@/lib/types"

/**
 * Dropdown of the storage classes or load balancer pools enabled in the panel settings.
 * The current value stays listed even when it was disabled later.
 */
export function PlacementField({
  value,
  options = [],
  defaultName,
  extra = [],
  placeholder = "none enabled",
  ...field
}: FieldProps & {
  value: string
  options?: string[]
  defaultName?: string
  /** More choices after the options. */
  extra?: { value: string; label: string }[]
  /** Shown while nothing is selected. */
  placeholder?: string
  onChange: (value: string) => void
}) {
  const known = !value || options.includes(value) || extra.some((e) => e.value === value)
  const choices = (known ? options : [value, ...options]).map((name) => ({
    value: name,
    label: (
      <>
        {name}
        {name === defaultName && (
          <Badge variant="secondary" className="ml-1 font-sans text-[10px]">
            default
          </Badge>
        )}
        {!options.includes(name) && (
          <span className="font-sans text-xs text-muted-foreground">(no longer enabled)</span>
        )}
      </>
    ),
  }))
  const items = [...choices, ...extra]
  return <SelectField {...field} items={items} value={value} placeholder={placeholder} disabled={items.length === 0} />
}

/**
 * Load balancer pool selection with the pool's addresses (admins get pool details) or the hint and, when the
 * settings allow it, "ClusterIP" (NO_LOAD_BALANCER).
 */
export function PoolField({
  value,
  onChange,
  isAdmin,
  hint,
}: {
  value: string
  onChange: (value: string) => void
  isAdmin: boolean
  hint?: string
}) {
  const settings = useSettings().data
  const pool = usePools(isAdmin).data?.items.find((p) => p.name === value)
  const clusterOnly = value === NO_LOAD_BALANCER
  const details = pool && [pool.blocks?.join(", "), ...poolUsage(pool).map(formatPoolUsage)].filter(Boolean).join(" · ")
  return (
    <PlacementField
      id="pool"
      label="Load balancer pool"
      hint={clusterOnly ? "Reachable only inside the cluster, e.g. through a proxy server." : (details ?? hint)}
      value={value}
      options={settings?.loadBalancerPools}
      defaultName={settings?.defaultLoadBalancerPool}
      extra={settings?.allowClusterIP || clusterOnly ? [{ value: NO_LOAD_BALANCER, label: "ClusterIP" }] : []}
      onChange={onChange}
    />
  )
}

type NetworkDraft = Pick<SettingsDraft, "ports" | "pool" | "lbIP" | "trafficPolicy" | "ipv6">

const trafficPolicies: { value: TrafficPolicy; label: string; description: string }[] = [
  {
    value: "Local",
    label: "Local",
    description: "Routes directly to the workload node (Preserve Client Source IP).",
  },
  { value: "Cluster", label: "Cluster", description: "Routes over the nodes via SNAT." },
]

/**
 * What administrators set for the network of a server: ports, pool, fixed IPs, traffic policy and IPv6. Shared by the
 * create form and the settings page, which passes the saved server for its addresses.
 */
export function NetworkFields({
  draft,
  onChange,
  errors,
  server,
}: {
  draft: NetworkDraft
  onChange: (patch: Partial<NetworkDraft>) => void
  errors: Record<string, string>
  server?: GameServer
}) {
  const domain = useSettings().data?.externalDomain
  const address = server && serverIPs(server).join(", ")
  const seen = address && domain ? `, users see ${serverAddress(server, domain)}` : ""
  return (
    <>
      <PortsField ports={draft.ports} onChange={(ports) => onChange({ ports })} error={errors.ports} />
      {/* A fixed IP belongs to the previous pool. */}
      <PoolField value={draft.pool} onChange={(pool) => onChange({ pool, lbIP: "" })} isAdmin />
      {draft.pool !== NO_LOAD_BALANCER && (
        <>
          <TextField
            id="lbip"
            label="Fixed IP (optional)"
            hint={
              server
                ? `Current address: ${address || "pending"}${seen}`
                : "Free addresses of the selected pool, one per IP family separated by a comma."
            }
            placeholder={address || "assigned automatically"}
            value={draft.lbIP}
            onChange={(lbIP) => onChange({ lbIP })}
            error={errors.loadBalancerIP}
          />
          <SelectField
            id="traffic-policy"
            label="External traffic policy"
            hint={trafficPolicies.find((p) => p.value === draft.trafficPolicy)?.description}
            items={trafficPolicies}
            value={draft.trafficPolicy}
            onChange={(trafficPolicy) => onChange({ trafficPolicy })}
          />
        </>
      )}
      <IPv6Field
        draft={draft}
        onChange={onChange}
        addresses={server?.spec.ipv6 ? server.status?.addresses : undefined}
      />
    </>
  )
}

/** Fixed IPs without the IPv6 ones ("192.0.2.170,2001:db8::5" -> "192.0.2.170"). */
function ipv4Only(fixedIPs: string) {
  return fixedIPs
    .split(",")
    .map((ip) => ip.trim())
    .filter((ip) => ip && !isIPv6(ip))
    .join(",")
}

/**
 * Asks for an IPv6 address too (PreferDualStack). Switching it off also drops a fixed IPv6 address:
 * the server would not get it any more.
 */
function IPv6Field({
  draft: { ipv6, lbIP },
  onChange,
  addresses,
}: {
  draft: NetworkDraft
  onChange: (patch: Partial<NetworkDraft>) => void
  /** Addresses of the saved server with IPv6 on, for the hint when it got none. */
  addresses?: string[]
}) {
  // Why the cluster gives services no IPv6 address (known before saving).
  const unavailable = usePools().data?.ipv6Missing
  const missing = !!addresses?.length && !addresses.some(isIPv6)
  const warning = unavailable ? "IPv6 not available in cluster." : missing && "no IPv6 address assigned."
  return (
    <SwitchField
      id="ipv6"
      label={
        <>
          IPv6
          <span className="text-xs font-normal text-muted-foreground">{ipv6 ? "PreferDualStack" : "SingleStack"}</span>
        </>
      }
      checked={ipv6}
      onChange={(on) => onChange({ ipv6: on, lbIP: on ? lbIP : ipv4Only(lbIP) })}
    >
      {!ipv6 ? (
        "Uses the first IP family of the cluster's service CIDRs."
      ) : warning ? (
        <span className="inline-flex items-center gap-1 text-warning" title={unavailable}>
          <AlertTriangleIcon className="size-3.5" />
          Warning: {warning}
        </span>
      ) : (
        "Also an IPv6 address if the cluster runs dual stack and the pool has an IPv6 block. The game must listen on IPv6."
      )}
    </SwitchField>
  )
}
