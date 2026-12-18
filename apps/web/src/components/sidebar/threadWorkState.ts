import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  resolveThreadListStatus,
  type ThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";

/** Where a thread stands for its owner, in the order the sidebar lists the groups. */
export const THREAD_WORK_STATES = ["needsYou", "working", "waitingPr", "standby"] as const;
export type ThreadWorkState = (typeof THREAD_WORK_STATES)[number];

const NEEDS_YOU: ReadonlySet<ThreadListStatus> = new Set([
  "approval",
  "input",
  "action",
  "request",
  "failed",
  "limited",
]);
const WORKING: ReadonlySet<ThreadListStatus> = new Set(["preparing", "working"]);

type WorkStateThread = Parameters<typeof resolveThreadListStatus>[0] &
  Pick<EnvironmentThreadShell, "pullRequests">;

/** An open pull request, or a linked one whose state is not known yet. */
function hasOpenPullRequest(thread: Pick<EnvironmentThreadShell, "pullRequests">) {
  return thread.pullRequests.some(
    (link) => link.snapshot === null || link.snapshot.state === "open",
  );
}

export function resolveThreadWorkState(thread: WorkStateThread): ThreadWorkState {
  const status = resolveThreadListStatus(thread);
  if (NEEDS_YOU.has(status)) return "needsYou";
  if (WORKING.has(status)) return "working";
  return hasOpenPullRequest(thread) ? "waitingPr" : "standby";
}

export interface ThreadWorkStateGroup<T> {
  readonly state: ThreadWorkState;
  readonly threads: readonly T[];
}

/** Non-empty groups in display order; each keeps the order its threads came in. */
export function groupThreadsByWorkState<T extends WorkStateThread>(
  threads: readonly T[],
): ReadonlyArray<ThreadWorkStateGroup<T>> {
  const byState = new Map<ThreadWorkState, T[]>();
  for (const thread of threads) {
    const state = resolveThreadWorkState(thread);
    const group = byState.get(state);
    if (group === undefined) byState.set(state, [thread]);
    else group.push(thread);
  }
  return THREAD_WORK_STATES.flatMap((state) => {
    const members = byState.get(state);
    return members === undefined ? [] : [{ state, threads: members }];
  });
}
