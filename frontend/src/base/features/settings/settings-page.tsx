import { useEffect, useMemo, useRef, useState } from "react"
import { SaveIcon, Undo2Icon } from "lucide-react"
import { toast } from "sonner"

import { appSettingsDraft, settingsCards } from "@/app/settings"
import { QueryState } from "@/base/components/query-state"
import { ScrollableTabsList } from "@/base/components/scrollable-tabs-list"
import { BrandingCard } from "@/base/features/settings/branding-card"
import { LegalCard } from "@/base/features/settings/legal-card"
import { SecurityCard } from "@/base/features/settings/security-card"
import { SsoCard } from "@/base/features/settings/sso-card"
import { SpeedtestServerCard } from "@/base/features/speedtest/speedtest-server-card"
import { UpgradeCard } from "@/base/features/settings/upgrade-card"
import { VersionsCard } from "@/base/features/settings/versions-card"
import { settingsDraft } from "@/base/features/settings/settings-draft"
import { useDraft } from "@/base/hooks/use-draft"
import { useTabParam } from "@/base/hooks/use-tab-param"
import { PageHeader } from "@/base/layout/page-header"
import { failed, useSettings, useUpdateSettings } from "@/base/lib/queries"
import type { PanelSettings } from "@/base/lib/types"
import { fieldErrors } from "@/base/lib/validation"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsTrigger } from "@/components/ui/tabs"

const header = { title: "Settings" }

/**
 * /settings (admins), one form in tabs: General (branding, legal texts, speedtest server), Sign-in (security, single
 * sign-on), the app's own tabs (app/settings.ts) and Updates (panel updates, software versions).
 */
export function PanelSettingsPage() {
  const settings = useSettings()
  return (
    <QueryState
      query={settings}
      skeleton={
        <div className="space-y-6">
          <PageHeader {...header} />
          <Skeleton className="h-[60vh] rounded-2xl" />
        </div>
      }
    >
      {(stored) => <SettingsForm key={JSON.stringify(stored)} stored={stored} />}
    </QueryState>
  )
}

function SettingsForm({ stored }: { stored: PanelSettings }) {
  const initial = useMemo(() => ({ ...settingsDraft(stored), ...appSettingsDraft(stored) }), [stored])
  const { draft, patch: onChange, dirty, reset } = useDraft(initial)
  // Discard mounts the cards again, so their own state (a rejected image, typed rows) goes too.
  const [resets, setResets] = useState(0)
  const save = useUpdateSettings({
    onSuccess: () => toast.success("Settings saved"),
    onError: failed("save the settings"),
  })
  const errors = fieldErrors(save.error)
  const discard = () => {
    reset()
    save.reset()
    setResets((n) => n + 1)
  }
  // Functional update: images are read asynchronously, two changes must not overwrite each other.
  const cards = { draft, onChange, errors, secretsSet: stored.secretsSet ?? [] }
  const [tab, setTab] = useTabParam("general")
  const panels = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const invalid = save.error && panels.current?.querySelector("[data-slot=field-error]")
    const name = invalid?.closest<HTMLElement>("[data-tab]")?.dataset.tab
    if (name) setTab(name)
    // Only a failed save leads to the tab with its first error; switching afterwards stays free.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [save.error])
  const tabs = [
    {
      value: "general",
      label: "General",
      content: (
        <>
          <BrandingCard {...cards} />
          {settingsCards.general.map((Card, i) => (
            <Card key={i} {...cards} />
          ))}
          <LegalCard {...cards} />
          <SpeedtestServerCard {...cards} />
        </>
      ),
    },
    {
      value: "sign-in",
      label: "Sign-in",
      content: (
        <>
          <SecurityCard {...cards} {...settingsCards.security} />
          <SsoCard {...cards} secretSet={stored.oidcClientSecretSet} />
        </>
      ),
    },
    ...settingsCards.tabs.map((t) => ({
      value: t.value,
      label: t.label,
      content: t.cards.map((Card, i) => <Card key={i} {...cards} />),
    })),
    {
      value: "updates",
      label: "Updates",
      content: (
        <>
          <UpgradeCard />
          <VersionsCard />
        </>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        {...header}
        actions={
          <>
            {dirty && (
              <Button variant="ghost" onClick={discard}>
                <Undo2Icon />
                Discard
              </Button>
            )}
            <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>
              {save.isPending ? <Spinner /> : <SaveIcon />}
              Save changes
            </Button>
          </>
        }
      />
      <Tabs value={tab} onValueChange={(v: string) => setTab(v)} className="gap-6">
        <ScrollableTabsList>
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </ScrollableTabsList>
        {/* Every tab stays mounted: the form is one, and cards hold what is typed but not in the draft yet. */}
        <div key={resets} ref={panels}>
          {tabs.map((t) => (
            <TabsContent key={t.value} value={t.value} data-tab={t.value} keepMounted className="space-y-6">
              {t.content}
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </div>
  )
}
