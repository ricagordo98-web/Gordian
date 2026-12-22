import type {
  EnvironmentProject,
  EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/shell";
import type { BranchInfo } from "@t3tools/contracts";

import { resolveThreadWorkState, type ThreadWorkState } from "../sidebar/threadWorkState";

export interface LinkedThread {
  readonly thread: EnvironmentThreadShell;
  readonly state: ThreadWorkState;
}

/** A branch nothing would be lost with: merged, clean, unused by any open thread. */
export function isSafeToDelete(branch: BranchInfo, threads: ReadonlyArray<LinkedThread>): boolean {
  return (
    branch.hasLocal &&
    !branch.isProtected &&
    !branch.isCurrent &&
    branch.uncommitted === 0 &&
    (branch.inDevelopment === true || branch.inMain === true) &&
    threads.every((linked) => linked.state === "done")
  );
}

/** Threads working on each branch of the repository `project` points at. */
export function threadsByBranch(
  project: EnvironmentProject,
  projects: ReadonlyArray<EnvironmentProject>,
  threads: ReadonlyArray<EnvironmentThreadShell>,
): ReadonlyMap<string, ReadonlyArray<LinkedThread>> {
  const repository = project.repositoryIdentity?.canonicalKey;
  const projectIds = new Set(
    projects
      .filter(
        (candidate) =>
          candidate.environmentId === project.environmentId &&
          (candidate.id === project.id ||
            candidate.workspaceRoot.toLowerCase() === project.workspaceRoot.toLowerCase() ||
            (repository !== undefined &&
              candidate.repositoryIdentity?.canonicalKey === repository)),
      )
      .map((candidate) => candidate.id),
  );
  const byBranch = new Map<string, LinkedThread[]>();
  for (const thread of threads) {
    if (thread.environmentId !== project.environmentId || !projectIds.has(thread.projectId)) {
      continue;
    }
    if (thread.branch == null || thread.archivedAt !== null) continue;
    // Helpers of another thread would only repeat it.
    if (thread.lineage.relationshipToParent === "subagent" || thread.lineage.sideChat === true) {
      continue;
    }
    const linked = byBranch.get(thread.branch) ?? [];
    linked.push({ thread, state: resolveThreadWorkState(thread) });
    byBranch.set(thread.branch, linked);
  }
  return byBranch;
}
