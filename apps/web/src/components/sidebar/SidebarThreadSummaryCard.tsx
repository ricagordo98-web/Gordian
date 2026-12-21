import type { ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { CircleAlertIcon, PencilLineIcon, SearchIcon, BrainIcon, TerminalIcon } from "lucide-react";

import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";
import { useThreadProjection } from "~/state/entities";
import { summarizeThread } from "./threadSummary";

/** The short account in a thread's hover card: what it is doing, what it said, what it changed. */
export function SidebarThreadSummaryCard(props: {
  readonly threadRef: ScopedThreadRef;
  readonly thread: Parameters<typeof resolveThreadListStatus>[0];
}) {
  const gt = useGT();
  const detail = useThreadProjection(props.threadRef);
  if (detail === null) return null;
  const facts = summarizeThread(detail.projection.visibleTurnItems, detail.projection.messages);
  if (facts.lastReply === null && facts.lastRequest === null && facts.now === null) return null;

  const status = resolveThreadListStatus(props.thread);
  const working = status === "working" || status === "preparing";
  const stopReason =
    status === "approval"
      ? gt`Waiting for your approval`
      : status === "input"
        ? gt`Waiting for your answer`
        : status === "action" || status === "request"
          ? gt`Waiting for you`
          : status === "failed"
            ? gt`Stopped with an error`
            : status === "limited"
              ? gt`Stopped at a usage limit`
              : null;
  const nowLabel =
    facts.now === null
      ? null
      : facts.now.kind === "editing"
        ? gt`Editing ${facts.now.detail}`
        : facts.now.kind === "running"
          ? gt`Running ${facts.now.detail}`
          : facts.now.kind === "searching"
            ? gt`Searching`
            : gt`Thinking`;
  const NowIcon =
    facts.now?.kind === "editing"
      ? PencilLineIcon
      : facts.now?.kind === "running"
        ? TerminalIcon
        : facts.now?.kind === "searching"
          ? SearchIcon
          : BrainIcon;

  return (
    <div
      data-testid="sidebar-thread-summary"
      className="mt-1 flex flex-col gap-1.5 border-t border-border/60 pt-2"
    >
      {facts.lastRequest ? (
        <div className="line-clamp-2 text-foreground/70">
          <span className="font-medium text-foreground/85">{gt`Asked`}</span> {facts.lastRequest}
        </div>
      ) : null}
      {stopReason ? (
        <div className="flex min-w-0 items-center gap-2 text-warning-foreground">
          <CircleAlertIcon aria-hidden className="size-3 shrink-0" />
          <span className="min-w-0 truncate">{stopReason}</span>
        </div>
      ) : null}
      {working && nowLabel ? (
        <div className="flex min-w-0 items-center gap-2 text-info-foreground">
          <NowIcon aria-hidden className="size-3 shrink-0" />
          <span className="min-w-0 truncate">{nowLabel}</span>
        </div>
      ) : null}
      {facts.lastReply ? (
        <div className="line-clamp-4 text-foreground/80">
          <span className="font-medium text-foreground/85">{gt`Said`}</span> {facts.lastReply}
        </div>
      ) : null}
      {facts.filesChanged > 0 ? (
        <div className="flex items-center gap-1.5 tabular-nums text-muted-foreground">
          <span>{gt`Files changed: ${facts.filesChanged}`}</span>
          <span className="text-diff-addition-foreground">+{facts.additions}</span>
          <span className="text-diff-deletion-foreground">−{facts.deletions}</span>
        </div>
      ) : null}
    </div>
  );
}
