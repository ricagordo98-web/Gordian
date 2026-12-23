import * as Schema from "effect/Schema";

/** Branch names that are never deleted and that other branches are compared against. */
export const PROTECTED_BRANCHES = ["development", "develop", "dev", "main", "master"] as const;

export const BranchInfo = Schema.Struct({
  name: Schema.String,
  isCurrent: Schema.Boolean,
  isProtected: Schema.Boolean,
  hasLocal: Schema.Boolean,
  hasRemote: Schema.Boolean,
  /** Commits that are on no remote and not yet part of a main branch. */
  unpushed: Schema.Number,
  behindRemote: Schema.Number,
  /** Null when the repository has no development branch. */
  inDevelopment: Schema.NullOr(Schema.Boolean),
  /** Null when the repository has no main branch. */
  inMain: Schema.NullOr(Schema.Boolean),
  lastCommitAt: Schema.String,
  lastCommitSubject: Schema.String,
  worktreePath: Schema.NullOr(Schema.String),
  uncommitted: Schema.Number,
});
export type BranchInfo = typeof BranchInfo.Type;

export const BranchOverviewInput = Schema.Struct({
  cwd: Schema.NonEmptyString,
  /** Fetch from the remote before reading. */
  fetch: Schema.Boolean,
  /** Leave out branches that exist only on the remote. */
  localOnly: Schema.optional(Schema.Boolean),
});

export const BranchOverview = Schema.Struct({
  isRepo: Schema.Boolean,
  hasRemote: Schema.Boolean,
  /** The repository's shared Git folder, the same for all of its worktrees. */
  gitDir: Schema.optional(Schema.String),
  fetchError: Schema.NullOr(Schema.String),
  branches: Schema.Array(BranchInfo),
});
export type BranchOverview = typeof BranchOverview.Type;

export const CheckoutStateInput = Schema.Struct({
  /** The thread's own checkout; no other repository is looked at. */
  cwd: Schema.NonEmptyString,
});

export type CheckoutStateInput = typeof CheckoutStateInput.Type;

export const RepositoryState = Schema.Struct({
  name: Schema.String,
  branch: Schema.NullOr(Schema.String),
  /** The checkout is on a branch of its own, which could be deleted. */
  isSeparateBranch: Schema.Boolean,
  uncommitted: Schema.Number,
  unpushed: Schema.Number,
  /** The development (or main) branch looked into; null when there is none. */
  base: Schema.NullOr(Schema.String),
  /** Everything committed here is already part of the base branch. */
  integrated: Schema.Boolean,
  /** The repository's main folder, from which the thread's worktree can be removed. */
  mainPath: Schema.String,
  isWorktree: Schema.Boolean,
  /** The remote is a TFS or Azure DevOps repository. */
  usesTfs: Schema.Boolean,
});
export type RepositoryState = typeof RepositoryState.Type;

/** Null when the thread's folder is not a repository. */
export const CheckoutState = Schema.Struct({ repository: Schema.NullOr(RepositoryState) });
export type CheckoutState = typeof CheckoutState.Type;

export const BranchActionInput = Schema.Struct({
  cwd: Schema.NonEmptyString,
  /** "close" also leaves the branch first, when it is the one checked out in this folder.
   * "discard" removes a worktree and its branch, losing whatever was not pushed. */
  action: Schema.Literals(["sync", "push", "delete", "close", "discard"]),
  /** The branch to push, delete, close or discard; ignored when syncing. */
  branch: Schema.optional(Schema.NonEmptyString),
});

export const BranchActionResult = Schema.Struct({
  results: Schema.Array(
    Schema.Struct({
      branch: Schema.String,
      outcome: Schema.Literals(["updated", "upToDate", "pushed", "deleted", "skipped"]),
      detail: Schema.String,
    }),
  ),
});
export type BranchActionResult = typeof BranchActionResult.Type;

export class BranchManagerError extends Schema.TaggedError<BranchManagerError>()(
  "BranchManagerError",
  { message: Schema.String, cause: Schema.optional(Schema.Defect()) },
) {}
