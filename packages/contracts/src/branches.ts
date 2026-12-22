import * as Schema from "effect/Schema";

import { ProjectId } from "./baseSchemas.ts";

/** Branch names that are never deleted and that other branches are compared against. */
export const PROTECTED_BRANCHES = ["development", "develop", "main", "master"] as const;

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
});

export const BranchOverview = Schema.Struct({
  isRepo: Schema.Boolean,
  hasRemote: Schema.Boolean,
  fetchError: Schema.NullOr(Schema.String),
  branches: Schema.Array(BranchInfo),
});
export type BranchOverview = typeof BranchOverview.Type;

export const CheckoutStateInput = Schema.Struct({
  cwd: Schema.NonEmptyString,
  /** The thread's project, whose other repositories the thread works in too. */
  projectId: Schema.NullOr(ProjectId),
  worktreePath: Schema.NullOr(Schema.NonEmptyString),
});

export type CheckoutStateInput = typeof CheckoutStateInput.Type;

export const RepositoryState = Schema.Struct({
  name: Schema.String,
  branch: Schema.NullOr(Schema.String),
  /** The checkout is on a branch of its own, which could be deleted. */
  isSeparateBranch: Schema.Boolean,
  uncommitted: Schema.Number,
  unpushed: Schema.Number,
});
export type RepositoryState = typeof RepositoryState.Type;

/** Only the repositories that still hold work which closing would leave behind. */
export const CheckoutState = Schema.Struct({ pending: Schema.Array(RepositoryState) });
export type CheckoutState = typeof CheckoutState.Type;

export const BranchActionInput = Schema.Struct({
  cwd: Schema.NonEmptyString,
  action: Schema.Literals(["sync", "push", "delete"]),
  /** The branch to push or delete; ignored when syncing. */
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
