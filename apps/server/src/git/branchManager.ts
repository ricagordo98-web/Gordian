import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import {
  type BranchActionResult,
  type BranchInfo,
  BranchManagerError,
  type BranchOverview,
  type CheckoutState,
  PROTECTED_BRANCHES,
} from "@t3tools/contracts";

import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";

const MAX_REMOTE_ONLY_BRANCHES = 100;
const CONCURRENCY = 6;
const NETWORK_TIMEOUT_MS = 90_000;

type Outcome = BranchActionResult["results"][number]["outcome"];

const isProtected = (name: string) => (PROTECTED_BRANCHES as readonly string[]).includes(name);

const lines = (text: string) => text.split("\n").filter((line) => line.trim() !== "");

const run = Effect.fn("BranchManager.run")(function* (
  cwd: string,
  args: ReadonlyArray<string>,
  timeoutMs?: number,
) {
  const git = yield* GitVcsDriver.GitVcsDriver;
  return yield* git
    .execute({
      operation: "BranchManager",
      cwd,
      args,
      allowNonZeroExit: true,
      ...(timeoutMs === undefined ? {} : { timeoutMs }),
    })
    .pipe(
      Effect.mapError(
        (cause) => new BranchManagerError({ message: `git ${args[0]} failed.`, cause }),
      ),
    );
});

const read = (cwd: string, args: ReadonlyArray<string>) =>
  run(cwd, args).pipe(
    Effect.map((result) => (result.exitCode === 0 ? result.stdout.trim() : null)),
  );

const count = (cwd: string, args: ReadonlyArray<string>) =>
  read(cwd, args).pipe(Effect.map((out) => Number(out ?? 0) || 0));

const uncommittedCount = (cwd: string) =>
  read(cwd, ["status", "--porcelain", "--untracked-files=all"]).pipe(
    Effect.map((out) => (out === null ? 0 : lines(out).length)),
  );

const findRef = Effect.fn("BranchManager.findRef")(function* (
  cwd: string,
  names: ReadonlyArray<string>,
) {
  for (const name of names) {
    for (const ref of [`refs/remotes/origin/${name}`, `refs/heads/${name}`]) {
      if ((yield* read(cwd, ["rev-parse", "--verify", "--quiet", ref])) !== null) return ref;
    }
  }
  return null;
});

/** The refs branches are compared against, preferring the remote's copy. */
const baseRefs = Effect.fn("BranchManager.baseRefs")(function* (cwd: string) {
  return {
    development: yield* findRef(cwd, ["development", "develop", "dev"]),
    main: yield* findRef(cwd, ["main", "master"]),
  };
});

/** Whether merging `ref` into `base` would change nothing, which also covers squash merges. */
const isContained = Effect.fn("BranchManager.isContained")(function* (
  cwd: string,
  ref: string,
  base: string,
) {
  const ancestor = yield* run(cwd, ["merge-base", "--is-ancestor", ref, base]);
  if (ancestor.exitCode === 0) return true;
  const merged = yield* run(cwd, ["merge-tree", "--write-tree", base, ref]);
  if (merged.exitCode !== 0) return false;
  const tree = yield* read(cwd, ["rev-parse", `${base}^{tree}`]);
  return tree !== null && merged.stdout.split("\n")[0]?.trim() === tree;
});

const worktrees = (cwd: string) =>
  read(cwd, ["worktree", "list", "--porcelain"]).pipe(
    Effect.map((out) => {
      const byBranch = new Map<string, string>();
      let path = "";
      for (const line of lines(out ?? "")) {
        if (line.startsWith("worktree ")) path = line.slice("worktree ".length).trim();
        else if (line.startsWith("branch refs/heads/")) {
          byBranch.set(line.slice("branch refs/heads/".length).trim(), path);
        }
      }
      return byBranch;
    }),
  );

const repository = Effect.fn("BranchManager.repository")(function* (cwd: string) {
  const isRepo = (yield* read(cwd, ["rev-parse", "--is-inside-work-tree"])) === "true";
  const hasRemote = isRepo && (yield* read(cwd, ["remote", "get-url", "origin"])) !== null;
  return { isRepo, hasRemote };
});

const fetchRemote = (cwd: string) =>
  run(cwd, ["fetch", "--prune", "origin"], NETWORK_TIMEOUT_MS).pipe(
    Effect.map((result) => (result.exitCode === 0 ? null : result.stderr.trim().slice(0, 300))),
    Effect.catch((error) => Effect.succeed(error.message)),
  );

interface Ref {
  readonly name: string;
  local: boolean;
  remote: boolean;
  lastCommitAt: string;
  lastCommitSubject: string;
}

const listRefs = (cwd: string, localOnly: boolean) =>
  read(cwd, [
    "for-each-ref",
    "--sort=-committerdate",
    "--format=%(refname)%00%(committerdate:iso-strict)%00%(contents:subject)",
    "refs/heads",
    "refs/remotes/origin",
  ]).pipe(
    Effect.map((out) => {
      const refs = new Map<string, Ref>();
      for (const line of lines(out ?? "")) {
        const [full = "", date = "", subject = ""] = line.split("\0");
        const local = full.startsWith("refs/heads/");
        const name = full.replace(/^refs\/(heads|remotes\/origin)\//, "");
        if (name === "HEAD") continue;
        const ref = refs.get(name) ?? {
          name,
          local: false,
          remote: false,
          lastCommitAt: date,
          lastCommitSubject: subject,
        };
        if (local) {
          ref.local = true;
          // The local tip is what the user works on.
          ref.lastCommitAt = date;
          ref.lastCommitSubject = subject;
        } else ref.remote = true;
        refs.set(name, ref);
      }
      let remoteOnly = 0;
      return [...refs.values()].filter(
        (ref) => ref.local || (!localOnly && ++remoteOnly <= MAX_REMOTE_ONLY_BRANCHES),
      );
    }),
  );

const describeBranch = Effect.fn("BranchManager.describeBranch")(function* (
  cwd: string,
  ref: Ref,
  context: {
    readonly current: string | null;
    readonly bases: { readonly development: string | null; readonly main: string | null };
    readonly trees: ReadonlyMap<string, string>;
  },
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const fullRef = ref.local ? `refs/heads/${ref.name}` : `refs/remotes/origin/${ref.name}`;
  const contained = (base: string | null) =>
    base === null ? Effect.succeed(null) : isContained(cwd, fullRef, base);
  const inDevelopment = yield* contained(context.bases.development);
  const inMain = yield* contained(context.bases.main);
  const unpushed =
    !ref.local || inDevelopment === true || inMain === true
      ? 0
      : yield* count(cwd, ["rev-list", "--count", fullRef, "--not", "--remotes"]);
  const behindRemote =
    ref.local && ref.remote
      ? yield* count(cwd, ["rev-list", "--count", `${fullRef}..refs/remotes/origin/${ref.name}`])
      : 0;
  const worktreePath = context.trees.get(ref.name) ?? null;
  const uncommitted =
    worktreePath === null
      ? 0
      : yield* uncommittedCount(worktreePath).pipe(
          // Git still lists a worktree whose folder is being deleted, or already is.
          Effect.catch((error) =>
            fileSystem.exists(worktreePath).pipe(
              Effect.orElseSucceed(() => true),
              Effect.flatMap((exists) => (exists ? Effect.fail(error) : Effect.succeed(0))),
            ),
          ),
        );
  return {
    name: ref.name,
    isCurrent: ref.name === context.current,
    isProtected: isProtected(ref.name),
    hasLocal: ref.local,
    hasRemote: ref.remote,
    unpushed,
    behindRemote,
    inDevelopment,
    inMain,
    lastCommitAt: ref.lastCommitAt,
    lastCommitSubject: ref.lastCommitSubject,
    worktreePath,
    uncommitted,
  } satisfies BranchInfo;
});

export const readBranchOverview = Effect.fn("BranchManager.overview")(function* (input: {
  readonly cwd: string;
  readonly fetch: boolean;
  readonly localOnly?: boolean | undefined;
}) {
  const { isRepo, hasRemote } = yield* repository(input.cwd);
  if (!isRepo) {
    return { isRepo, hasRemote, fetchError: null, branches: [] } satisfies BranchOverview;
  }
  const fetchError = input.fetch && hasRemote ? yield* fetchRemote(input.cwd) : null;
  const context = {
    current: yield* read(input.cwd, ["branch", "--show-current"]),
    bases: yield* baseRefs(input.cwd),
    trees: yield* worktrees(input.cwd),
  };
  const refs = yield* listRefs(input.cwd, input.localOnly === true);
  const branches = yield* Effect.forEach(refs, (ref) => describeBranch(input.cwd, ref, context), {
    concurrency: CONCURRENCY,
  });
  const gitDir = yield* read(input.cwd, [
    "rev-parse",
    "--path-format=absolute",
    "--git-common-dir",
  ]);
  return {
    isRepo,
    hasRemote,
    ...(gitDir === null ? {} : { gitDir }),
    fetchError,
    branches,
  } satisfies BranchOverview;
});

/** What closing a thread that works in this folder would leave behind. */
export const readCheckoutState = Effect.fn("BranchManager.checkoutState")(function* (cwd: string) {
  const { isRepo, hasRemote } = yield* repository(cwd);
  if (!isRepo) return { repository: null } satisfies CheckoutState;
  if (hasRemote) yield* fetchRemote(cwd);
  const remoteUrl = hasRemote ? yield* read(cwd, ["remote", "get-url", "origin"]) : null;
  const root = (yield* read(cwd, ["rev-parse", "--show-toplevel"])) ?? cwd;
  const listed = yield* read(cwd, ["worktree", "list", "--porcelain"]);
  const mainPath =
    lines(listed ?? "")[0]
      ?.replace(/^worktree /, "")
      .trim() ?? root;
  const branch = (yield* read(cwd, ["branch", "--show-current"])) || null;
  const uncommitted = yield* uncommittedCount(cwd);
  const bases = yield* baseRefs(cwd);
  const base = bases.development ?? bases.main;
  const integrated = base !== null && (yield* isContained(cwd, "HEAD", base));
  // A merged branch is often deleted on the remote, which leaves its commits looking unpushed.
  const unpushed =
    hasRemote && !integrated
      ? yield* count(cwd, ["rev-list", "--count", "HEAD", "--not", "--remotes"])
      : 0;
  return {
    repository: {
      name: root.split("/").at(-1) ?? root,
      branch,
      isSeparateBranch: branch !== null && !isProtected(branch),
      uncommitted,
      unpushed,
      base: base?.replace(/^refs\/(heads|remotes\/origin)\//, "") ?? null,
      integrated,
      mainPath,
      isWorktree: mainPath.toLowerCase() !== root.toLowerCase(),
      usesTfs: remoteUrl?.includes("/_git/") ?? false,
    },
  } satisfies CheckoutState;
});

const result = (branch: string, outcome: Outcome, detail = "") => ({ branch, outcome, detail });

/** Brings the local main branches up to the remote, fast-forward only. */
const sync = Effect.fn("BranchManager.sync")(function* (cwd: string) {
  const fetchError = yield* fetchRemote(cwd);
  if (fetchError !== null) return yield* new BranchManagerError({ message: fetchError });
  const trees = yield* worktrees(cwd);
  const results = [];
  for (const name of PROTECTED_BRANCHES) {
    const local = yield* read(cwd, ["rev-parse", "--verify", "--quiet", `refs/heads/${name}`]);
    const remote = yield* read(cwd, [
      "rev-parse",
      "--verify",
      "--quiet",
      `refs/remotes/origin/${name}`,
    ]);
    if (local === null || remote === null) continue;
    if (local === remote) {
      results.push(result(name, "upToDate"));
      continue;
    }
    const worktree = trees.get(name);
    if (worktree !== undefined && (yield* uncommittedCount(worktree)) > 0) {
      results.push(result(name, "skipped", "It has uncommitted changes."));
      continue;
    }
    const update = yield* worktree === undefined
      ? run(cwd, ["fetch", ".", `refs/remotes/origin/${name}:refs/heads/${name}`])
      : run(worktree, ["merge", "--ff-only", `refs/remotes/origin/${name}`]);
    results.push(
      update.exitCode === 0
        ? result(name, "updated")
        : result(name, "skipped", "It has its own commits, so it cannot fast-forward."),
    );
  }
  return results;
});

const push = Effect.fn("BranchManager.push")(function* (cwd: string, branch: string) {
  const pushed = yield* run(
    cwd,
    ["push", "--set-upstream", "origin", `refs/heads/${branch}:refs/heads/${branch}`],
    NETWORK_TIMEOUT_MS,
  );
  if (pushed.exitCode !== 0) {
    return yield* new BranchManagerError({ message: pushed.stderr.trim().slice(0, 300) });
  }
  return [result(branch, "pushed")];
});

/** Switches the folder to the development (or main) branch so a finished branch can be deleted. */
const leave = Effect.fn("BranchManager.leave")(function* (cwd: string, branch: string) {
  if ((yield* read(cwd, ["branch", "--show-current"])) !== branch) return;
  const bases = yield* baseRefs(cwd);
  const base = bases.development ?? bases.main;
  const refuse = (message: string) => Effect.fail(new BranchManagerError({ message }));
  if (base === null || !(yield* isContained(cwd, "HEAD", base))) {
    return yield* refuse("This branch is not integrated yet.");
  }
  if ((yield* uncommittedCount(cwd)) > 0) return yield* refuse("There are uncommitted changes.");
  const switched = yield* run(cwd, [
    "switch",
    base.replace(/^refs\/(heads|remotes\/origin)\//, ""),
  ]);
  if (switched.exitCode !== 0) return yield* refuse(switched.stderr.trim().slice(0, 300));
});

/** The driver's removal outlasts a large `node_modules` and never leaves a folder half deleted. */
const removeWorktree = Effect.fn("BranchManager.removeWorktree")(function* (
  cwd: string,
  path: string,
  force: boolean,
) {
  const git = yield* GitVcsDriver.GitVcsDriver;
  yield* git
    .removeWorktree({ cwd, path, force })
    .pipe(
      Effect.mapError(
        (cause) => new BranchManagerError({ message: cause.detail.slice(0, 300), cause }),
      ),
    );
});

/** Deletes a local branch and its worktree, only when nothing would be lost. */
const remove = Effect.fn("BranchManager.delete")(function* (cwd: string, branch: string) {
  const overview = yield* readBranchOverview({ cwd, fetch: false, localOnly: true });
  const info = overview.branches.find((candidate) => candidate.name === branch);
  const refuse = (message: string) => Effect.fail(new BranchManagerError({ message }));
  if (!info?.hasLocal) return yield* refuse("This branch no longer exists locally.");
  if (info.isProtected || info.isCurrent) return yield* refuse("This branch cannot be deleted.");
  if (info.uncommitted > 0) return yield* refuse("Its worktree has uncommitted changes.");
  const saved = info.inDevelopment === true || info.inMain === true;
  if (!saved && (!info.hasRemote || info.unpushed > 0)) {
    return yield* refuse("It has commits that are not on the remote.");
  }
  if (info.worktreePath !== null) {
    yield* removeWorktree(cwd, info.worktreePath, false);
  }
  const deleted = yield* run(cwd, ["branch", "-D", branch]);
  if (deleted.exitCode !== 0) return yield* refuse(deleted.stderr.trim().slice(0, 300));
  return [result(branch, "deleted")];
});

/** Removes a worktree and its branch without saving; never the main folder or a main branch. */
const discard = Effect.fn("BranchManager.discard")(function* (cwd: string, branch: string) {
  const refuse = (message: string) => Effect.fail(new BranchManagerError({ message }));
  const path = (yield* worktrees(cwd)).get(branch);
  const current = yield* read(cwd, ["branch", "--show-current"]);
  if (isProtected(branch) || current === branch || path === undefined) {
    return yield* refuse("Only a branch in its own worktree can be discarded.");
  }
  yield* removeWorktree(cwd, path, true);
  const deleted = yield* run(cwd, ["branch", "-D", branch]);
  if (deleted.exitCode !== 0) return yield* refuse(deleted.stderr.trim().slice(0, 300));
  return [result(branch, "deleted")];
});

export const runBranchAction = Effect.fn("BranchManager.action")(function* (input: {
  readonly cwd: string;
  readonly action: "sync" | "push" | "delete" | "close" | "discard";
  readonly branch?: string | undefined;
}) {
  const { hasRemote } = yield* repository(input.cwd);
  if (input.action === "sync") {
    if (!hasRemote) return { results: [] } satisfies BranchActionResult;
    return { results: yield* sync(input.cwd) } satisfies BranchActionResult;
  }
  const branch = input.branch;
  if (branch === undefined || branch.startsWith("-")) {
    return yield* new BranchManagerError({ message: "No branch was given." });
  }
  if (input.action === "discard") {
    return { results: yield* discard(input.cwd, branch) } satisfies BranchActionResult;
  }
  if (input.action === "close") yield* leave(input.cwd, branch);
  const results =
    input.action === "push" ? yield* push(input.cwd, branch) : yield* remove(input.cwd, branch);
  return { results } satisfies BranchActionResult;
});
