import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type {
  EnvironmentProject,
  EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/shell";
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
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import { BranchCard } from "./BranchCard";
import { type BranchRun, BranchRunStatus } from "./BranchRunStatus";
import { isSafeToDelete, type LinkedThread, threadsByBranch } from "./branchThreads";
import { uniqueByFolder, useSyncBranches } from "./useSyncBranches";

type View = "project" | "local";
type Filter = "all" | "threads" | "attention" | "safe";

const PARALLEL_READS = 3;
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

const folderKeyOf = (project: EnvironmentProject) =>
  `${project.environmentId}:${project.id}:${project.workspaceRoot}`;

/** Every folder of a project that can be a repository of its own, each as a project to read. */
const foldersOf = (project: EnvironmentProject): ReadonlyArray<EnvironmentProject> => [
  project,
  ...(project.trackedFolders ?? []).map((folder) => ({
    ...project,
    title: `${project.title} · ${folder.name}`,
    workspaceRoot: folder.path,
  })),
];

interface BranchEntry {
  readonly key: string;
  readonly project: EnvironmentProject;
  readonly branch: BranchInfo;
  readonly threads: ReadonlyArray<LinkedThread>;
  readonly hasRemote: boolean;
}

const sharesRepository = (a: BranchOverview, b: BranchOverview | undefined) =>
  a === b || (a.gitDir !== undefined && a.gitDir === b?.gitDir);

/** One entry per branch, also when several projects are folders of the same repository. */
function branchEntries(
  scope: ReadonlyArray<EnvironmentProject>,
  projects: ReadonlyArray<EnvironmentProject>,
  overviews: ReadonlyMap<string, BranchOverview>,
  threads: ReadonlyArray<EnvironmentThreadShell>,
  localOnly: boolean,
): ReadonlyArray<BranchEntry> {
  const entries = new Map<string, BranchEntry>();
  for (const project of scope) {
    const overview = overviews.get(folderKeyOf(project));
    if (overview === undefined) continue;
    const linked = threadsByBranch(project, projects, threads);
    const repository = `${project.environmentId}:${overview.gitDir ?? project.workspaceRoot}`;
    for (const branch of overview.branches) {
      if (localOnly && !branch.hasLocal) continue;
      const key = `${repository}:${branch.name}`;
      const known = entries.get(key);
      if (known === undefined) {
        entries.set(key, {
          key,
          project,
          branch,
          threads: linked.get(branch.name) ?? NO_THREADS,
          hasRemote: overview.hasRemote,
        });
      } else if (branch.isCurrent && !known.branch.isCurrent) {
        // The branch a project's folder is on belongs to that project, and must not be deleted.
        entries.set(key, { ...known, project, branch });
      }
    }
  }
  return [...entries.values()].toSorted((a, b) =>
    localOnly
      ? Date.parse(b.branch.lastCommitAt) - Date.parse(a.branch.lastCommitAt)
      : Number(b.branch.isProtected) - Number(a.branch.isProtected),
  );
}

/** The branches of the projects in `scope`; `localOnly` leaves out those only on the remote. */
function BranchList({
  scope,
  projects,
  localOnly,
}: {
  readonly scope: ReadonlyArray<EnvironmentProject>;
  readonly projects: ReadonlyArray<EnvironmentProject>;
  readonly localOnly: boolean;
}) {
  const gt = useGT();
  const read = useAtomCommand(projectEnvironment.branchOverview, { reportFailure: false });
  const act = useAtomCommand(projectEnvironment.branchAction, { reportFailure: false });
  const threads = useQuietThreadShells();
  const { sync, syncing } = useSyncBranches();
  const [overviews, setOverviews] = useState<ReadonlyMap<string, BranchOverview>>(new Map());
  const [readErrors, setReadErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const [pending, setPending] = useState(1);
  const [branchRun, setBranchRun] = useState<BranchRun | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [confirmingCleanup, setConfirmingCleanup] = useState(false);
  const latest = useRef(new Map<string, number>());
  const closed = useRef(false);

  const loadProject = async (project: EnvironmentProject, fetch: boolean) => {
    const key = folderKeyOf(project);
    const request = (latest.current.get(key) ?? 0) + 1;
    latest.current.set(key, request);
    const result = await read({
      environmentId: project.environmentId,
      input: { cwd: project.workspaceRoot, fetch, localOnly },
    });
    if (request !== latest.current.get(key)) return;
    if (result._tag === "Failure") {
      const failure = squashAtomCommandFailure(result);
      const message = failure instanceof Error ? failure.message : gt`Could not read the branches.`;
      setReadErrors((current) => new Map(current).set(key, message));
      return;
    }
    setReadErrors((current) => {
      const next = new Map(current);
      next.delete(key);
      return next;
    });
    setOverviews((current) => new Map(current).set(key, result.value));
  };

  // Each machine reads a few repositories at a time, so one that is slow or offline holds up no other.
  const load = async (targets: ReadonlyArray<EnvironmentProject>, fetch: boolean) => {
    setPending((current) => current + 1);
    const byEnvironment = new Map<string, EnvironmentProject[]>();
    for (const project of targets) {
      const queue = byEnvironment.get(project.environmentId);
      if (queue) queue.push(project);
      else byEnvironment.set(project.environmentId, [project]);
    }
    await Promise.all(
      [...byEnvironment.values()].flatMap((queue) =>
        Array.from({ length: PARALLEL_READS }, async () => {
          while (!closed.current) {
            const project = queue.shift();
            if (project === undefined) return;
            await loadProject(project, fetch);
          }
        }),
      ),
    );
    setPending((current) => current - 1);
  };

  // Local state shows at once. One project is then fetched behind it; fetching all of them is left to the button.
  const readOnOpen = useEffectEvent(async () => {
    await load(uniqueByFolder(scope), false);
    if (!localOnly) await load(scope, true);
    setPending((current) => current - 1);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads the repositories on disk, through a timer, once per mounted view
  useEffect(() => {
    closed.current = false;
    const timer = window.setTimeout(() => void readOnOpen(), 0);
    return () => {
      closed.current = true;
      window.clearTimeout(timer);
    };
  }, []);

  const run = async (targets: ReadonlyArray<BranchEntry>, action: "push" | "delete") => {
    const failed: string[] = [];
    const report = (done: number) =>
      setBranchRun({
        action,
        targets: targets.map(({ key, branch }) => ({ key, name: branch.name })),
        done,
        failed: [...failed],
      });
    report(0);
    for (const [index, { project, branch }] of targets.entries()) {
      const result = await act({
        environmentId: project.environmentId,
        input: { cwd: project.workspaceRoot, action, branch: branch.name },
      });
      if (result._tag === "Failure") {
        const failure = squashAtomCommandFailure(result);
        failed.push(`${branch.name}: ${failure instanceof Error ? failure.message : ""}`);
      } else if (action === "delete") {
        // Removing a worktree can take seconds, so each branch leaves the list as it goes.
        setOverviews((current) => {
          const next = new Map(current);
          for (const [key, overview] of current) {
            if (sharesRepository(overview, current.get(folderKeyOf(project)))) {
              next.set(key, withoutLocalBranch(overview, branch.name));
            }
          }
          return next;
        });
      }
      report(index + 1);
    }
    if (action === "push" && failed.length === 0) setBranchRun(null);
    const touched = targets.map(({ project }) => overviews.get(folderKeyOf(project)));
    await load(
      uniqueByFolder(scope).filter((project) => {
        const overview = overviews.get(folderKeyOf(project));
        return touched.some((other) => overview && sharesRepository(overview, other));
      }),
      false,
    );
  };

  const entries = branchEntries(scope, projects, overviews, threads, localOnly);
  const isSafe = (entry: BranchEntry) => isSafeToDelete(entry.branch, entry.threads);
  const safe = entries.filter(isSafe);
  const matches: Record<Filter, (entry: BranchEntry) => boolean> = {
    all: () => true,
    threads: (entry) => entry.threads.length > 0,
    attention: (entry) => needsAttention(entry.branch),
    safe: isSafe,
  };
  const needle = query.trim().toLowerCase();
  const visible = entries
    .filter(matches[filter])
    .filter(
      (entry) =>
        needle === "" ||
        entry.branch.name.toLowerCase().includes(needle) ||
        (localOnly && entry.project.title.toLowerCase().includes(needle)) ||
        entry.threads.some((linked) => linked.thread.title.toLowerCase().includes(needle)),
    );
  const loading = pending > 0;
  const busy = branchRun !== null && branchRun.done < branchRun.targets.length;
  const deleting = busy && branchRun.action === "delete";
  const activityOf = (key: string) => {
    if (!busy) return null;
    const index = branchRun.targets.findIndex((target) => target.key === key);
    if (index < branchRun.done) return null;
    return index === branchRun.done ? branchRun.action : "queued";
  };
  const loaded = [...overviews.values()];
  const hasRemote = loaded.some((overview) => overview.hasRemote);
  const searchLabel = localOnly
    ? gt`Search branches, threads or projects`
    : gt`Search branches or threads`;
  const errors = scope.flatMap((project) => {
    const message = readErrors.get(folderKeyOf(project));
    if (message === undefined) return [];
    return [localOnly ? `${project.title}: ${message}` : message];
  });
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
              {entries.filter(matches[tile.value]).length}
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
            placeholder={searchLabel}
            aria-label={searchLabel}
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={() => void load(uniqueByFolder(scope), true)}
        >
          <RefreshCwIcon aria-hidden className={cn("size-3.5", loading && "animate-spin")} />
          {gt`Fetch`}
        </Button>
        <Button
          size="sm"
          disabled={syncing || !hasRemote}
          onClick={() => void sync(scope).then(() => load(uniqueByFolder(scope), false))}
        >
          {syncing
            ? gt`Syncing…`
            : localOnly
              ? gt`Sync all repositories`
              : gt`Sync development and main`}
        </Button>
      </div>

      {errors.length > 0 ? (
        <p className="text-xs whitespace-pre-line text-destructive-foreground">
          {errors.join("\n")}
        </p>
      ) : null}
      {loaded.some((overview) => overview.fetchError !== null) ? (
        <p className="text-xs text-warning-foreground">
          {gt`The remote could not be reached, so this shows what was last fetched.`}
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {visible.map((entry) => (
          <BranchCard
            key={entry.key}
            branch={entry.branch}
            project={localOnly ? entry.project : null}
            threads={entry.threads}
            hasRemote={entry.hasRemote}
            busy={busy}
            activity={activityOf(entry.key)}
            onPush={() => void run([entry], "push")}
            onDelete={() => void run([entry], "delete")}
          />
        ))}
        {visible.length === 0 ? (
          <li className="list-none py-10 text-center text-sm text-muted-foreground">
            {loading && entries.length === 0
              ? gt`Reading branches…`
              : localOnly || loaded.some((overview) => overview.isRepo)
                ? gt`No branches match.`
                : gt`This project is not a Git repository.`}
          </li>
        ) : null}
      </ul>

      {branchRun !== null && (deleting || !busy) ? (
        <BranchRunStatus run={branchRun} onDismiss={() => setBranchRun(null)} />
      ) : null}
      {safe.length > 0 && !deleting ? (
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
                  void run(safe, "delete");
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
  const [view, setView] = useState<View>("project");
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
          <div className="min-w-48 flex-1">
            <DialogTitle>{gt`Branches`}</DialogTitle>
            <p className="text-xs text-muted-foreground">
              {gt`What each branch holds, where it already is and which threads use it.`}
            </p>
          </div>
          {view === "project" ? (
            <ProjectPicker projects={projects} selected={project} onSelect={setSelected} />
          ) : null}
          <ToggleGroup
            aria-label={gt`Branches to show`}
            value={[view]}
            onValueChange={(next) => {
              const value = next[0];
              if (value === "project" || value === "local") setView(value);
            }}
          >
            <Toggle value="project">{gt`By project`}</Toggle>
            <Toggle value="local">{gt`All local`}</Toggle>
          </ToggleGroup>
        </div>
      </DialogHeader>
      <DialogPanel>
        {project ? (
          <BranchList
            key={view === "local" ? view : folderKeyOf(project)}
            scope={view === "local" ? projects.flatMap(foldersOf) : [project]}
            projects={projects}
            localOnly={view === "local"}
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
