import {
  AgenderError,
  type AgenderState,
  type AgenderTestResult,
  type AgenderUpdateInput,
  isListedThreadLineage,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as ServerConfig from "../config.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import { forkParked } from "../serverActivation.ts";

const DEFAULT_URL = "http://localhost:5018";
const KEY_SECRET = "agender-key";
const KEY_HEADER = "X-Gordian-Key";
const REQUEST_TIMEOUT = "10 seconds";
// Reopening a thread within this time takes the close back, so its entry is not sent before.
const UNDO_WINDOW_MS = 60_000;

const PendingEntry = Schema.Struct({
  key: Schema.String,
  threadId: ThreadId,
  title: Schema.String,
  startedAt: Schema.String,
  endedAt: Schema.String,
  queuedAtMs: Schema.Number,
  /** What `loggedUntil` held before this entry, put back when the close is undone. */
  previousLoggedUntil: Schema.NullOr(Schema.String),
});

const StoredState = Schema.Struct({
  url: Schema.String,
  projectIds: Schema.Array(ProjectId),
  pending: Schema.Array(PendingEntry),
  /** Per thread, the end of the work already logged: closing it again logs only what came after. */
  loggedUntil: Schema.Record(Schema.String, Schema.String),
  lastSentAt: Schema.NullOr(Schema.String),
  lastError: Schema.NullOr(Schema.String),
});
type StoredState = typeof StoredState.Type;

const StoredStateJson = Schema.fromJsonString(StoredState);
const decodeStoredState = Schema.decodeUnknownEffect(StoredStateJson);
const encodeStoredState = Schema.encodeEffect(StoredStateJson);

const EMPTY_STATE: StoredState = {
  url: DEFAULT_URL,
  projectIds: [],
  pending: [],
  loggedUntil: {},
  lastSentAt: null,
  lastError: null,
};

const StatusResponse = Schema.Struct({ projectName: Schema.NullOr(Schema.String) });

const isHttpUrl = (value: string) => {
  const url = URL.parse(value);
  return url !== null && (url.protocol === "http:" || url.protocol === "https:");
};

const entryTitle = (title: string) => title.replace(/\s*\(PR\s*#?\d+\)\s*$/i, "").trim();

export class Agender extends Context.Service<
  Agender,
  {
    readonly state: Effect.Effect<AgenderState, AgenderError>;
    readonly update: (input: AgenderUpdateInput) => Effect.Effect<AgenderState, AgenderError>;
    /** Asks Agender whether it accepts the stored key. */
    readonly test: Effect.Effect<AgenderTestResult, AgenderError>;
  }
>()("t3/agender/Agender") {}

const make = Effect.gen(function* () {
  const config = yield* ServerConfig.ServerConfig;
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const secrets = yield* ServerSecretStore.ServerSecretStore;
  const httpClient = yield* HttpClient.HttpClient;
  const sql = yield* SqlClient.SqlClient;
  const projections = yield* ProjectionStore.ProjectionStoreV2;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const filePath = path.join(config.stateDir, "agender.json");
  const lock = yield* Semaphore.make(1);

  const read = Effect.gen(function* () {
    if (!(yield* fileSystem.exists(filePath))) return EMPTY_STATE;
    return yield* decodeStoredState(yield* fileSystem.readFileString(filePath));
  }).pipe(
    Effect.mapError(
      (cause) => new AgenderError({ message: "Could not read the Agender settings.", cause }),
    ),
  );

  const change = Effect.fn("Agender.change")(function* (
    update: (current: StoredState) => StoredState,
  ) {
    const current = yield* read;
    const next = update(current);
    if (next === current) return next;
    yield* encodeStoredState(next).pipe(
      Effect.flatMap((contents) => writeFileStringAtomically({ filePath, contents })),
      Effect.provideService(FileSystem.FileSystem, fileSystem),
      Effect.provideService(Path.Path, path),
      Effect.mapError(
        (cause) => new AgenderError({ message: "Could not save the Agender settings.", cause }),
      ),
    );
    return next;
  }, lock.withPermits(1));

  const readKey = secrets.get(KEY_SECRET).pipe(
    Effect.map(Option.map((value) => new TextDecoder().decode(value))),
    Effect.mapError(
      (cause) => new AgenderError({ message: "Could not read the Agender key.", cause }),
    ),
  );

  const toClientState = Effect.fn("Agender.toClientState")(function* (stored: StoredState) {
    return {
      url: stored.url,
      hasKey: Option.isSome(yield* readKey),
      projectIds: stored.projectIds,
      pending: stored.pending.length,
      lastSentAt: stored.lastSentAt,
      lastError: stored.lastError,
    } satisfies AgenderState;
  });

  const send = Effect.fn("Agender.send")(
    function* (request: HttpClientRequest.HttpClientRequest) {
      const key = yield* readKey;
      if (Option.isNone(key)) {
        return yield* new AgenderError({ message: "Add the key created in Agender first." });
      }
      const response = yield* httpClient.execute(
        HttpClientRequest.setHeader(request, KEY_HEADER, key.value),
      );
      if (response.status === 401) {
        return yield* new AgenderError({ message: "Agender did not accept the key." });
      }
      return yield* HttpClientResponse.filterStatusOk(response);
    },
    Effect.timeout(REQUEST_TIMEOUT),
    Effect.catchTags({
      HttpClientError: (cause) =>
        Effect.fail(
          new AgenderError({
            message:
              cause.reason._tag === "StatusCodeError"
                ? `Agender answered with an error (${cause.reason.response.status}).`
                : "Agender is not reachable. Check that it is open and that the address is right.",
            cause,
          }),
        ),
      TimeoutError: (cause) =>
        Effect.fail(new AgenderError({ message: "Agender took too long to answer.", cause })),
    }),
  );

  const queueThread = Effect.fn("Agender.queueThread")(function* (threadId: ThreadId) {
    const { projectIds, loggedUntil } = yield* read;
    if (projectIds.length === 0) return;
    const thread = yield* projections.getThread(threadId);
    if (
      thread.settledOverride !== "settled" ||
      thread.settledAt === null ||
      !projectIds.includes(thread.projectId) ||
      !isListedThreadLineage(thread.lineage) ||
      thread.delegatedFrom != null
    ) {
      return;
    }
    const previousLoggedUntil = loggedUntil[threadId] ?? null;
    const [work] = yield* sql<{ startedAt: string | null; endedAt: string | null }>`
      SELECT MIN(requested_at) AS "startedAt",
        MAX(COALESCE(completed_at, requested_at)) AS "endedAt"
      FROM orchestration_v2_projection_runs
      WHERE thread_id = ${threadId} AND requested_at > ${previousLoggedUntil ?? ""}
    `;
    if (work === undefined || work.startedAt === null || work.endedAt === null) return;
    const entry = {
      key: `${threadId}:${work.startedAt}`,
      threadId,
      title: entryTitle(thread.title),
      startedAt: work.startedAt,
      endedAt: work.endedAt,
      queuedAtMs: DateTime.toEpochMillis(yield* DateTime.now),
      previousLoggedUntil,
    };
    yield* change((current) => ({
      ...current,
      pending: [...current.pending, entry],
      loggedUntil: { ...current.loggedUntil, [threadId]: entry.endedAt },
    }));
  });

  const undoThread = Effect.fn("Agender.undoThread")(function* (threadId: ThreadId) {
    const nowMs = DateTime.toEpochMillis(yield* DateTime.now);
    yield* change((current) => {
      const undone = current.pending.find(
        (entry) => entry.threadId === threadId && nowMs - entry.queuedAtMs < UNDO_WINDOW_MS,
      );
      if (undone === undefined) return current;
      const { [threadId]: _, ...loggedUntil } = current.loggedUntil;
      return {
        ...current,
        pending: current.pending.filter((entry) => entry !== undone),
        loggedUntil:
          undone.previousLoggedUntil === null
            ? loggedUntil
            : { ...loggedUntil, [threadId]: undone.previousLoggedUntil },
      };
    });
  });

  const sendPending = Effect.fn("Agender.sendPending")(function* () {
    const { url, pending } = yield* read;
    const now = yield* DateTime.now;
    const due = pending.filter(
      (entry) => DateTime.toEpochMillis(now) - entry.queuedAtMs >= UNDO_WINDOW_MS,
    );
    for (const entry of due) {
      const error = yield* HttpClientRequest.post(
        new URL("/api/integrations/gordian/entries", url),
      ).pipe(
        HttpClientRequest.bodyJson({
          key: entry.key,
          title: entry.title,
          startedAt: entry.startedAt,
          endedAt: entry.endedAt,
        }),
        Effect.mapError(
          (cause) => new AgenderError({ message: "Could not write the Agender entry.", cause }),
        ),
        Effect.flatMap(send),
        Effect.as(null),
        Effect.catchTags({ AgenderError: (failure) => Effect.succeed(failure.message) }),
      );
      yield* change((current) =>
        error === null
          ? {
              ...current,
              pending: current.pending.filter((other) => other.key !== entry.key),
              lastSentAt: DateTime.formatIso(now),
              lastError: null,
            }
          : current.lastError === error
            ? current
            : { ...current, lastError: error },
      );
    }
  });

  const logFailure = (message: string) =>
    Effect.catch((cause: unknown) => Effect.logWarning(message, { cause }));

  yield* forkParked(
    orchestrator.streamDomainEvents.pipe(
      Stream.runForEach((event) =>
        event.type === "thread.settled"
          ? queueThread(event.threadId).pipe(logFailure("Could not log a closed thread in Agender"))
          : event.type === "thread.unsettled"
            ? undoThread(event.threadId).pipe(
                logFailure("Could not take back a closed thread's Agender entry"),
              )
            : Effect.void,
      ),
      logFailure("Agender thread event stream failed"),
    ),
  );
  yield* forkParked(
    sendPending().pipe(
      logFailure("Could not send entries to Agender"),
      Effect.repeat(Schedule.spaced("1 minute")),
    ),
  );

  return Agender.of({
    state: read.pipe(Effect.flatMap(toClientState)),
    update: Effect.fn("Agender.update")(function* (input) {
      const url = input.url?.trim();
      if (url !== undefined && !isHttpUrl(url)) {
        return yield* new AgenderError({
          message: "The address must start with http:// or https://.",
        });
      }
      const key = input.key?.trim();
      if (key !== undefined) {
        yield* (
          key === ""
            ? secrets.remove(KEY_SECRET)
            : secrets.set(KEY_SECRET, new TextEncoder().encode(key))
        ).pipe(
          Effect.mapError(
            (cause) => new AgenderError({ message: "Could not save the Agender key.", cause }),
          ),
        );
      }
      const { project } = input;
      const next = yield* change((current) => ({
        ...current,
        url: url ?? current.url,
        projectIds:
          project === undefined
            ? current.projectIds
            : [
                ...current.projectIds.filter((id) => id !== project.id),
                ...(project.enabled ? [project.id] : []),
              ],
        lastError: url !== undefined || key !== undefined ? null : current.lastError,
      }));
      return yield* toClientState(next);
    }),
    test: Effect.gen(function* () {
      const { url } = yield* read;
      const response = yield* send(
        HttpClientRequest.get(new URL("/api/integrations/gordian/status", url)),
      );
      const { projectName } = yield* HttpClientResponse.schemaBodyJson(StatusResponse)(
        response,
      ).pipe(
        Effect.mapError(
          (cause) => new AgenderError({ message: "That address is not an Agender server.", cause }),
        ),
      );
      return { projectName };
    }).pipe(Effect.withSpan("Agender.test")),
  });
});

export const layer = Layer.effect(Agender, make);
