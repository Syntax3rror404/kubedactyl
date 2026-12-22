import { useState } from "react"
import { LinkIcon } from "lucide-react"
import { useOutletContext, useSearchParams } from "react-router"

import { FileManager } from "@/base/features/files/file-manager"
import { Button } from "@/components/ui/button"
import { FilePullDialog } from "@/features/servers/components/file-pull-dialog"
import { JobProgressList } from "@/features/servers/components/job-progress-list"
import { useFileContainer } from "@/features/servers/hooks/use-file-container"
import type { ServerContext } from "@/features/servers/server-layout"

/** /servers/:server/files: the file manager; the file container starts on demand (useFileContainer). */
export function FilesPage() {
  const { server } = useOutletContext<ServerContext>()
  const name = server.metadata.name
  const [params, setParams] = useSearchParams()
  const dir = params.get("dir") || "/"
  const [pulling, setPulling] = useState(false)
  const { files, jobs } = useFileContainer(name)

  return (
    <FileManager
      files={files}
      root="container"
      dir={dir}
      onNavigate={(d) => setParams(d === "/" ? {} : { dir: d })}
      onArchiveJob={() => void jobs.refetch()}
      actions={
        <Button size="sm" variant="outline" onClick={() => setPulling(true)}>
          <LinkIcon />
          From URL
        </Button>
      }
    >
      <JobProgressList
        server={name}
        jobs={jobs.data}
        kinds={["pull", "compress", "decompress"]}
        limit={3}
        showDone={false}
      />
      {pulling && <FilePullDialog server={name} dir={dir} onClose={() => setPulling(false)} />}
    </FileManager>
  )
}
