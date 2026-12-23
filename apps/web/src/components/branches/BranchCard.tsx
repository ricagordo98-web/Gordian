import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import type { BranchInfo } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";
import {
  ArrowUpIcon,
  CheckIcon,
  CloudIcon,
  CloudOffIcon,
  GitBranchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "~/lib/utils";
import { useNowMinute } from "~/hooks/useNowMinute";
import { useBranchManagerStore } from "../../branchManagerStore";
import { formatRelativeTimeLabel } from "../../timestampFormat";
import { buildThreadRouteParams } from "../../threadRoutes";
import { ProjectFavicon } from "../ProjectFavicon";
import { WORK_STATE_LABELS } from "../sidebar/SidebarWorkState";
import { useWorkStateColorClasses } from "../sidebar/workStateColors";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";
import { isSafeToDelete, type LinkedThread } from "./branchThreads";

function Pill(props: { readonly tone: "good" | "warn" | "muted"; readonly children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-3xs font-medium whitespace-nowrap",
        props.tone === "good" && "border-success/30 bg-success/10 text-success-foreground",
        props.tone === "warn" && "border-warning/30 bg-warning/10 text-warning-foreground",
        props.tone === "muted" && "text-muted-foreground",
      )}
    >
      {props.children}
    </span>
  );
}

function ContainedPill(props: { readonly label: string; readonly contained: boolean }) {
  const Icon = props.contained ? CheckIcon : XIcon;
  return (
    <Pill tone={props.contained ? "good" : "muted"}>
      <Icon aria-hidden className="size-3" />
      {props.label}
    </Pill>
  );
}

function ThreadChip({ linked }: { readonly linked: LinkedThread }) {
  const m = useMessages();
  const navigate = useNavigate();
  const color = useWorkStateColorClasses(linked.state);
  const { thread } = linked;
  return (
    <button
      type="button"
      onClick={() => {
        useBranchManagerStore.getState().setOpen(false);
        void navigate({
          to: "/$environmentId/$threadId",
          params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
        });
      }}
      className={cn(
        "inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        color.surface,
      )}
    >
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", color.bar)} />
      <span className="truncate">{thread.title}</span>
      <span className={cn("shrink-0 text-3xs font-semibold uppercase", color.text)}>
        {m(WORK_STATE_LABELS[linked.state])}
      </span>
    </button>
  );
}

interface BranchCardProps {
  readonly branch: BranchInfo;
  /** Named on the card when the list mixes projects. */
  readonly project: EnvironmentProject | null;
  readonly threads: ReadonlyArray<LinkedThread>;
  readonly hasRemote: boolean;
  readonly busy: boolean;
  /** What the running action is doing to this branch, if it is one of its targets. */
  readonly activity: "push" | "delete" | "queued" | null;
  readonly onPush: () => void;
  readonly onDelete: () => void;
}

export function BranchCard(props: BranchCardProps) {
  const gt = useGT();
  const m = useMessages();
  const nowIso = useNowMinute();
  const [confirming, setConfirming] = useState(false);
  const { activity, branch, project, threads } = props;
  const saved = branch.inDevelopment === true || branch.inMain === true;
  const canPush = props.hasRemote && branch.hasLocal && !branch.isProtected && branch.unpushed > 0;
  const canDelete =
    branch.hasLocal &&
    !branch.isProtected &&
    !branch.isCurrent &&
    branch.uncommitted === 0 &&
    (saved || (branch.hasRemote && branch.unpushed === 0));
  return (
    <li
      data-testid="branch-card"
      aria-busy={activity === "push" || activity === "delete"}
      className={cn(
        "flex list-none flex-col gap-2 rounded-xl border bg-card p-3 transition-colors [contain-intrinsic-block-size:auto_88px] [content-visibility:auto] hover:border-foreground/20",
        activity === "delete" && "border-destructive/40 bg-destructive/5",
        activity === "queued" && "opacity-60",
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            branch.isProtected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
          )}
        >
          <GitBranchIcon aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{branch.name}</span>
            {branch.isCurrent ? <Pill tone="good">{gt`Current`}</Pill> : null}
            {branch.worktreePath && !branch.isCurrent ? (
              <Pill tone="muted">{gt`Worktree`}</Pill>
            ) : null}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {project ? (
              <span className="font-medium text-foreground/80">
                <ProjectFavicon
                  project={project}
                  fallbackProjects={[]}
                  className="me-1 inline-block size-3 align-[-2px]"
                />
                {project.title}
                {" · "}
              </span>
            ) : null}
            {branch.lastCommitSubject}
            {" · "}
            {formatRelativeTimeLabel(branch.lastCommitAt, Date.parse(`${nowIso}:00Z`), m)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {activity === "queued" ? (
            <span className="text-xs text-muted-foreground">{gt`Waiting…`}</span>
          ) : activity !== null ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium">
              <Spinner size="xs" aria-hidden />
              {activity === "delete" ? gt`Deleting…` : gt`Pushing…`}
            </span>
          ) : null}
          {activity === null && canPush ? (
            <Button size="xs" variant="outline" disabled={props.busy} onClick={props.onPush}>
              <ArrowUpIcon aria-hidden className="size-3" />
              {gt`Push`}
            </Button>
          ) : null}
          {activity === null && canDelete ? (
            confirming ? (
              <>
                <Button size="xs" variant="ghost" onClick={() => setConfirming(false)}>
                  {gt`Cancel`}
                </Button>
                <Button
                  size="xs"
                  variant="destructive"
                  disabled={props.busy}
                  onClick={() => {
                    setConfirming(false);
                    props.onDelete();
                  }}
                >
                  {gt`Delete local branch`}
                </Button>
              </>
            ) : (
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={gt`Delete ${{ branch: branch.name }}`}
                disabled={props.busy}
                onClick={() => setConfirming(true)}
              >
                <Trash2Icon aria-hidden />
              </Button>
            )
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 ps-10">
        {branch.hasRemote ? (
          <Pill tone="muted">
            <CloudIcon aria-hidden className="size-3" />
            {branch.hasLocal ? gt`On remote` : gt`Remote only`}
          </Pill>
        ) : (
          <Pill tone={saved ? "muted" : "warn"}>
            <CloudOffIcon aria-hidden className="size-3" />
            {gt`Not on remote`}
          </Pill>
        )}
        {branch.unpushed > 0 ? (
          <Pill tone="warn">{gt`${{ count: String(branch.unpushed) }} not pushed`}</Pill>
        ) : null}
        {branch.behindRemote > 0 ? (
          <Pill tone="warn">{gt`${{ count: String(branch.behindRemote) }} behind`}</Pill>
        ) : null}
        {branch.uncommitted > 0 ? (
          <Pill tone="warn">{gt`${{ count: String(branch.uncommitted) }} uncommitted`}</Pill>
        ) : null}
        {branch.inDevelopment === null || branch.isProtected ? null : (
          <ContainedPill label={gt`In development`} contained={branch.inDevelopment} />
        )}
        {branch.inMain === null || branch.isProtected ? null : (
          <ContainedPill label={gt`In main`} contained={branch.inMain} />
        )}
        {isSafeToDelete(branch, threads) ? <Pill tone="good">{gt`Safe to delete`}</Pill> : null}
      </div>
      {threads.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 ps-10">
          {threads.map((linked) => (
            <ThreadChip key={linked.thread.id} linked={linked} />
          ))}
        </div>
      ) : null}
    </li>
  );
}
