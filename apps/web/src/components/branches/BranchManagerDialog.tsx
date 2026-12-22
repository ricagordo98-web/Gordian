import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import type { BranchInfo, BranchOverview } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { GitBranchIcon, RefreshCwIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { cn } from "~/lib/utils";
import { useBranchManagerStore } from "../../branchManagerStore";
import { useProjects, useQuietThreadShells } from "../../state/entities";
import { projectEnvironment } from "../../state/projects";
import { useAtomCommand } from "../../state/use-atom-command";
import { ProjectPicker } from "../tasks/ProjectPicker";
import { Button } from "../ui/button";
import { Dialog, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { BranchCard } from "./BranchCard";
import { isSafeToDelete, type LinkedThread, threadsByBranch } from "./branchThreads";
import { useSyncBranches } from "./useSyncBranches";

type Filter = "all" | "threads" | "attention" | "safe";

const NO_THREADS: ReadonlyArray<LinkedThread> = [];

const needsAttention = (branch: BranchInfo) =>
  branch.uncommitted > 0 || branch.unpushed > 0 || branch.behindRemote > 0;

const withoutLocalBranch = (overview: BranchOverview, name: string): BranchOverview => ({
  ...overview,
  branches: overview.branches.flatMap((branch) => {
    if (branch.name !== name) return [branch];
    return branch.hasRemote
      ? [{ ...branch, hasLocal: false, worktreePath: null, unpushed: 0, behindRemote: 0 }]
      : [];
  }),
});

function RepositoryBranches({
  project,
  projects,
}: {
  readonly project: EnvironmentProject;
  readonly projects: ReadonlyArray<EnvironmentProject>;
}) {
  const gt = useGT();
  const read = useAtomCommand(projectEnvironment.branchOverview, { reportFailure: false });
  const act = useAtomCommand(projectEnvironment.branchAction, { reportFailure: false });
  const threads = useQuietThreadShells();
  const { sync, syncing } = useSyncBranches();
  const [overview, setOverview] = useState<BranchOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [confirmingCleanup, setConfirmingCleanup] = useState(false);
  const latest = useRef(0);

  const load = async (fetch: boolean) => {
    const request = ++latest.current;
    setLoading(true);
    const result = await read({
      environmentId: project.environmentId,
      input: { cwd: project.workspaceRoot, fetch },
    });
    if (request !== latest.current) return;
    setLoading(false);
    if (result._tag === "Failure") {
      const failure = squashAtomCommandFailure(result);
      setError(failure instanceof Error ? failure.message : gt`Could not read the branches.`);
      return;
    }
    setError(null);
    setOverview(result.value);
  };

  // Local state shows at once, then the remote is fetched behind it.
  const readOnOpen = useEffectEvent(async () => {
    await load(false);
    await load(true);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads the repository on disk, through a timer, once per mounted view
  useEffect(() => {
    const timer = window.setTimeout(() => void readOnOpen(), 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  const run = async (branches: ReadonlyArray<string>, action: "push" | "delete") => {
    setBusy(true);
    let failed: string | null = null;
    for (const branch of branches) {
      const result = await act({
        environmentId: project.environmentId,
        input: { cwd: project.workspaceRoot, action, branch },
      });
      if (result._tag === "Failure") {
        const failure = squashAtomCommandFailure(result);
        failed = `${branch}: ${failure instanceof Error ? failure.message : ""}`;
      } else if (action === "delete") {
        // Removing a worktree can take seconds, so each branch leaves the list as it goes.
        setOverview((current) => current && withoutLocalBranch(current, branch));
      }
    }
    setBusy(false);
    await load(false);
    if (failed !== null) setError(failed);
  };

  const linked = threadsByBranch(project, projects, threads);
  const threadsOf = (branch: BranchInfo) => linked.get(branch.name) ?? NO_THREADS;
  const branches = overview?.branches ?? [];
  const safe = branches.filter((branch) => isSafeToDelete(branch, threadsOf(branch)));
  const matches: Record<Filter, (branch: BranchInfo) => boolean> = {
    all: () => true,
    threads: (branch) => threadsOf(branch).length > 0,
    attention: needsAttention,
    safe: (branch) => isSafeToDelete(branch, threadsOf(branch)),
  };
  const needle = query.trim().toLowerCase();
  const visible = branches
    .filter(matches[filter])
    .filter(
      (branch) =>
        needle === "" ||
        branch.name.toLowerCase().includes(needle) ||
        threadsOf(branch).some((entry) => entry.thread.title.toLowerCase().includes(needle)),
    )
    .toSorted((a, b) => Number(b.isProtected) - Number(a.isProtected));
  const tiles: ReadonlyArray<{ value: Filter; label: string }> = [
    { value: "all", label: gt`All branches` },
    { value: "threads", label: gt`With threads` },
    { value: "attention", label: gt`Need attention` },
    { value: "safe", label: gt`Safe to delete` },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((tile) => (
          <button
            key={tile.value}
            type="button"
            aria-pressed={filter === tile.value}
            onClick={() => setFilter(tile.value)}
            className={cn(
              "flex cursor-pointer flex-col rounded-xl border px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              filter === tile.value ? "border-primary bg-primary/10" : "bg-card hover:bg-accent/50",
            )}
          >
            <span className="text-2xl font-semibold tabular-nums">
              {branches.filter(matches[tile.value]).length}
            </span>
            <span className="text-xs text-muted-foreground">{tile.label}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-40 flex-1">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={gt`Search branches or threads`}
            aria-label={gt`Search branches or threads`}
          />
        </div>
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void load(true)}>
          <RefreshCwIcon aria-hidden className={cn("size-3.5", loading && "animate-spin")} />
          {gt`Fetch`}
        </Button>
        <Button
          size="sm"
          disabled={syncing || overview?.hasRemote !== true}
          onClick={() => void sync([project]).then(() => load(false))}
        >
          {syncing ? gt`Syncing…` : gt`Sync development and main`}
        </Button>
      </div>

      {error ? <p className="text-xs text-destructive-foreground">{error}</p> : null}
      {overview?.fetchError ? (
        <p className="text-xs text-warning-foreground">
          {gt`The remote could not be reached, so this shows what was last fetched.`}
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {visible.map((branch) => (
          <BranchCard
            key={branch.name}
            branch={branch}
            threads={threadsOf(branch)}
            hasRemote={overview?.hasRemote === true}
            busy={busy}
            onPush={() => void run([branch.name], "push")}
            onDelete={() => void run([branch.name], "delete")}
          />
        ))}
        {visible.length === 0 ? (
          <li className="list-none py-10 text-center text-sm text-muted-foreground">
            {overview === null
              ? gt`Reading branches…`
              : overview.isRepo
                ? gt`No branches match.`
                : gt`This project is not a Git repository.`}
          </li>
        ) : null}
      </ul>

      {safe.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/30 bg-success/10 px-3 py-2">
          <span className="text-xs">
            {gt`${{ count: String(safe.length) }} merged branches have nothing left to lose.`}
          </span>
          {confirmingCleanup ? (
            <span className="flex gap-2">
              <Button size="xs" variant="ghost" onClick={() => setConfirmingCleanup(false)}>
                {gt`Cancel`}
              </Button>
              <Button
                size="xs"
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  setConfirmingCleanup(false);
                  void run(
                    safe.map((branch) => branch.name),
                    "delete",
                  );
                }}
              >
                {gt`Delete ${{ count: String(safe.length) }} local branches`}
              </Button>
            </span>
          ) : (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmingCleanup(true)}
            >
              {gt`Clean up`}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function BranchManagerBody() {
  const gt = useGT();
  const projects = useProjects().filter(
    (project) => project.isScratch !== true && project.archivedAt == null,
  );
  const [selected, setSelected] = useState<EnvironmentProject | null>(null);
  const initialKey = useBranchManagerStore((state) => state.projectKey);
  const project =
    selected ??
    projects.find((candidate) => `${candidate.environmentId}:${candidate.id}` === initialKey) ??
    projects[0] ??
    null;
  return (
    <>
      <DialogHeader>
        <div className="flex flex-wrap items-center gap-3 pe-8">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <GitBranchIcon aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle>{gt`Branches`}</DialogTitle>
            <p className="text-xs text-muted-foreground">
              {gt`What each branch holds, where it already is and which threads use it.`}
            </p>
          </div>
          <ProjectPicker projects={projects} selected={project} onSelect={setSelected} />
        </div>
      </DialogHeader>
      <DialogPanel>
        {project ? (
          <RepositoryBranches
            key={`${project.environmentId}:${project.id}`}
            project={project}
            projects={projects}
          />
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">{gt`No projects yet.`}</p>
        )}
      </DialogPanel>
    </>
  );
}

export function BranchManagerDialog() {
  const open = useBranchManagerStore((state) => state.open);
  const setOpen = useBranchManagerStore((state) => state.setOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPopup className="max-w-3xl">{open ? <BranchManagerBody /> : null}</DialogPopup>
    </Dialog>
  );
}
