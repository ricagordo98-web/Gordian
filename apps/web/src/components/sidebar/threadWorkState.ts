import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  resolveThreadListStatus,
  type ThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";

/** Where a thread stands for its owner, in the order the sidebar lists the groups. */
export const THREAD_WORK_STATES = ["needsYou", "working", "waitingPr", "standby", "done"] as const;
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
  Pick<EnvironmentThreadShell, "pullRequests"> & {
    readonly title?: string;
    readonly settledAt?: string | null;
    readonly updatedAt?: string;
    readonly latestRun?: {
      readonly completedAt: string | null;
      readonly startedAt: string | null;
    } | null;
    readonly latestUserMessageAt?: string | null;
  };

/** The `(PR 312)` suffix a thread title carries while its pull request is open. */
const PR_TITLE_SUFFIX = /\(PR\s*#?\d+\)\s*$/i;

export function hasPrTitleSuffix(title: string | undefined): boolean {
  return title !== undefined && PR_TITLE_SUFFIX.test(title);
}

/** A linked pull request known to be open; the title suffix covers hosts that report no state. */
function hasOpenPullRequest(thread: Pick<EnvironmentThreadShell, "pullRequests">) {
  return thread.pullRequests.some((link) => link.snapshot?.state === "open");
}

export function resolveThreadWorkState(thread: WorkStateThread): ThreadWorkState {
  if (thread.settledAt != null) return "done";
  const status = resolveThreadListStatus(thread);
  if (NEEDS_YOU.has(status)) return "needsYou";
  if (WORKING.has(status)) return "working";
  return hasOpenPullRequest(thread) || hasPrTitleSuffix(thread.title) ? "waitingPr" : "standby";
}

/** Whole days since the thread last moved, or null when its last activity is unknown. */
export function idleDays(
  thread: Pick<WorkStateThread, "updatedAt" | "latestRun" | "latestUserMessageAt">,
  nowMs: number,
): number | null {
  // `updatedAt` also moves for pinning, reordering and title edits, so real activity comes first.
  const lastActive =
    thread.latestRun?.completedAt ??
    thread.latestRun?.startedAt ??
    thread.latestUserMessageAt ??
    thread.updatedAt;
  const lastActiveMs = Date.parse(lastActive ?? "");
  return Number.isNaN(lastActiveMs)
    ? null
    : Math.max(0, Math.floor((nowMs - lastActiveMs) / 86_400_000));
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
