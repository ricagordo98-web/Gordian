import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { useGT } from "gt-react";
import { GitBranchIcon, RefreshCwIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { useClientSettings } from "~/hooks/useSettings";
import { useBranchManagerStore } from "../../branchManagerStore";
import { projectOptionsKey } from "../../projectOptions";
import { useProjects } from "../../state/entities";
import { useSyncBranches } from "../branches/useSyncBranches";
import { ThreadDetailsControl } from "./ThreadDetailsControl";
import { THREAD_DETAILS_PANEL_LABEL_CLASS } from "./threadDetailsPanelStyles";

/** Sync and branch management, in the Workspace section. */
export function ThreadDetailsBranchRows({ project }: { readonly project: EnvironmentProject }) {
  const gt = useGT();
  const scope = useClientSettings((settings) => settings.sidebarSyncScope);
  const projects = useProjects().filter(
    (candidate) => candidate.isScratch !== true && candidate.archivedAt == null,
  );
  const { sync, syncing } = useSyncBranches();
  return (
    <>
      <ThreadDetailsControl
        size="xs"
        variant="ghost"
        part="row"
        panel
        disabled={syncing}
        onClick={() => void sync(scope === "all" ? projects : [project])}
      >
        <RefreshCwIcon className={cn("size-3.5", syncing && "animate-spin")} />
        <span className={THREAD_DETAILS_PANEL_LABEL_CLASS}>
          {scope === "all" ? gt`Sync all repositories` : gt`Sync development and main`}
        </span>
      </ThreadDetailsControl>
      <ThreadDetailsControl
        size="xs"
        variant="ghost"
        part="row"
        panel
        onClick={() =>
          useBranchManagerStore
            .getState()
            .openFor(projectOptionsKey(project.environmentId, project.id))
        }
      >
        <GitBranchIcon className="size-3.5" />
        <span className={THREAD_DETAILS_PANEL_LABEL_CLASS}>{gt`Manage branches`}</span>
      </ThreadDetailsControl>
    </>
  );
}
