import { GeneralSection } from "@/features/eggs/components/editor/general-section"
import { ImagesSection } from "@/features/eggs/components/editor/images-section"
import { InstallSection } from "@/features/eggs/components/editor/install-section"
import { ProcessSection } from "@/features/eggs/components/editor/process-section"
import { VariablesSection } from "@/features/eggs/components/editor/variables-section"
import type { SectionId, SectionProps } from "@/features/eggs/lib/egg-draft"

const components: Record<SectionId, React.ComponentType<SectionProps>> = {
  config: GeneralSection,
  images: ImagesSection,
  process: ProcessSection,
  variables: VariablesSection,
  install: InstallSection,
}

/** One part of the egg editor (edit page tab or wizard step). */
export function EggSection({ id, ...section }: { id: SectionId } & SectionProps) {
  const Section = components[id]
  return <Section {...section} />
}
