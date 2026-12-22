import { ScaleIcon } from "lucide-react"

import { FormField } from "@/base/components/fields"
import { Markdown } from "@/base/components/markdown"
import { GroupLabel } from "@/base/components/section-heading"
import { SettingsCard } from "@/base/features/settings/settings-card"
import { tooLong, type SettingsCardProps } from "@/base/features/settings/settings-draft"
import { legalDocs, legalTitles, type LegalDoc } from "@/base/lib/format"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

const MAX_LEGAL = 20000

const placeholders: Record<LegalDoc, string> = {
  legalNotice: "# Legal notice\n\nName\nStreet 1\n12345 City\n\nE-mail: admin@example.com",
  privacyPolicy: "# Privacy policy\n\n## Controller\n…\n\n## Data we process\n…",
}

/** Imprint and privacy policy (Markdown) with a live preview; linked in the footer of every page. */
export function LegalCard({ draft, onChange, errors }: SettingsCardProps) {
  return (
    <SettingsCard
      icon={ScaleIcon}
      title="Legal notice & privacy policy"
      description="Markdown. Linked in the footer of every page, including sign-in; empty texts are not shown."
    >
      <Tabs defaultValue="legalNotice">
        <TabsList>
          {legalDocs.map((d) => (
            <TabsTrigger key={d} value={d}>
              {legalTitles[d]}
            </TabsTrigger>
          ))}
        </TabsList>
        {legalDocs.map((d) => {
          const text = draft[d]
          return (
            <TabsContent key={d} value={d} className="mt-4 grid gap-4 lg:grid-cols-2">
              <FormField
                id={d}
                label={legalTitles[d]}
                hint={`${text.length} / ${MAX_LEGAL} characters`}
                error={errors[d] ?? tooLong(text, MAX_LEGAL)}
              >
                {(control) => (
                  <Textarea
                    {...control}
                    rows={14}
                    className="font-mono text-xs"
                    value={text}
                    placeholder={placeholders[d]}
                    onChange={(e) => onChange({ [d]: e.target.value })}
                  />
                )}
              </FormField>
              <div className="rounded-lg border bg-muted/30 p-4">
                <GroupLabel className="mb-2">Preview</GroupLabel>
                {text.trim() ? (
                  <Markdown>{text}</Markdown>
                ) : (
                  <p className="text-sm text-muted-foreground">Nothing to show, the link stays hidden.</p>
                )}
              </div>
            </TabsContent>
          )
        })}
      </Tabs>
    </SettingsCard>
  )
}
