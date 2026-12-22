import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { useGT } from "gt-react";
import { useState } from "react";

import { projectEnvironment } from "../../state/projects";
import { useAtomCommand } from "../../state/use-atom-command";
import { stackedThreadToast, toastManager } from "../ui/toast";

/** Projects that share a folder are one repository to sync. */
export function uniqueByFolder(
  projects: ReadonlyArray<EnvironmentProject>,
): ReadonlyArray<EnvironmentProject> {
  const byFolder = new Map<string, EnvironmentProject>();
  for (const project of projects) {
    const key = `${project.environmentId}:${project.workspaceRoot.toLowerCase()}`;
    if (!byFolder.has(key)) byFolder.set(key, project);
  }
  return [...byFolder.values()];
}

/** Fast-forwards the local development and main branches of the given projects. */
export function useSyncBranches() {
  const gt = useGT();
  const act = useAtomCommand(projectEnvironment.branchAction, { reportFailure: false });
  const [syncing, setSyncing] = useState(false);

  const sync = async (projects: ReadonlyArray<EnvironmentProject>) => {
    setSyncing(true);
    const updated: string[] = [];
    const problems: string[] = [];
    let current = 0;
    for (const project of uniqueByFolder(projects)) {
      const result = await act({
        environmentId: project.environmentId,
        input: { cwd: project.workspaceRoot, action: "sync" },
      });
      if (result._tag === "Failure") {
        const failure = squashAtomCommandFailure(result);
        problems.push(`${project.title}: ${failure instanceof Error ? failure.message : ""}`);
        continue;
      }
      for (const entry of result.value.results) {
        if (entry.outcome === "updated") updated.push(`${project.title} (${entry.branch})`);
        else if (entry.outcome === "skipped") {
          problems.push(`${project.title} (${entry.branch}): ${entry.detail}`);
        } else current += 1;
      }
    }
    setSyncing(false);
    toastManager.add(
      stackedThreadToast({
        type: problems.length > 0 ? "warning" : "success",
        title:
          updated.length > 0
            ? gt`Updated ${{ branches: updated.join(", ") }}`
            : current > 0
              ? gt`Branches are already up to date`
              : gt`No branches to sync`,
        description: problems.join("\n"),
      }),
    );
  };

  return { sync, syncing };
}
