import * as Schema from "effect/Schema";

import { ProjectId } from "./baseSchemas.ts";

/** The connection to the user's Agender agenda, where closed threads are logged as time entries. */
export const AgenderState = Schema.Struct({
  url: Schema.String,
  hasKey: Schema.Boolean,
  projectIds: Schema.Array(ProjectId),
  /** Entries waiting to be sent. */
  pending: Schema.Number,
  lastSentAt: Schema.NullOr(Schema.String),
  lastError: Schema.NullOr(Schema.String),
});
export type AgenderState = typeof AgenderState.Type;

export const AgenderStateInput = Schema.Struct({});

export const AgenderUpdateInput = Schema.Struct({
  url: Schema.optional(Schema.String),
  /** An empty key forgets the stored one. */
  key: Schema.optional(Schema.String),
  project: Schema.optional(Schema.Struct({ id: ProjectId, enabled: Schema.Boolean })),
});
export type AgenderUpdateInput = typeof AgenderUpdateInput.Type;

export const AgenderTestResult = Schema.Struct({
  /** The Agender project that receives the entries; null when none is chosen there. */
  projectName: Schema.NullOr(Schema.String),
});
export type AgenderTestResult = typeof AgenderTestResult.Type;

export class AgenderError extends Schema.TaggedError<AgenderError>()("AgenderError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}
