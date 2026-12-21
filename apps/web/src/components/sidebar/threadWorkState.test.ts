import { describe, expect, it } from "vite-plus/test";

import {
  groupThreadsByWorkState,
  hasPrTitleSuffix,
  idleDays,
  resolveThreadWorkState,
} from "./threadWorkState";

type Input = Parameters<typeof resolveThreadWorkState>[0];

const thread = (overrides: Record<string, unknown> = {}) =>
  ({
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    pendingSubagentRequest: null,
    pendingGuestMessageCount: 0,
    runtime: null,
    blockedOnThreadWait: false,
    connectionPhase: "connected",
    remoteWorking: false,
    pullRequests: [],
    ...overrides,
  }) as unknown as Input;

const link = (state: "open" | "closed" | "merged" | null) => ({
  snapshot: state === null ? null : { state },
});

describe("resolveThreadWorkState", () => {
  it("puts a thread that waits for the user first", () => {
    expect(resolveThreadWorkState(thread({ hasPendingApprovals: true }))).toBe("needsYou");
  });

  it("calls a running agent working", () => {
    expect(resolveThreadWorkState(thread({ runtime: { status: "running" } }))).toBe("working");
  });

  it("waits on a PR while one is open and the agent is idle", () => {
    expect(resolveThreadWorkState(thread({ pullRequests: [link("open")] }))).toBe("waitingPr");
  });

  it("does not treat a linked PR with no known state as open", () => {
    expect(resolveThreadWorkState(thread({ pullRequests: [link(null)] }))).toBe("standby");
  });

  it("stops waiting once the PR is merged or closed", () => {
    expect(resolveThreadWorkState(thread({ pullRequests: [link("merged")] }))).toBe("standby");
    expect(resolveThreadWorkState(thread({ pullRequests: [link("closed")] }))).toBe("standby");
  });

  it("lets a running agent win over an open PR", () => {
    expect(
      resolveThreadWorkState(
        thread({ runtime: { status: "running" }, pullRequests: [link("open")] }),
      ),
    ).toBe("working");
  });
});

describe("groupThreadsByWorkState", () => {
  it("returns non-empty groups in display order and keeps each group's order", () => {
    const standbyFirst = thread({ id: "a" });
    const waiting = thread({ id: "b", pullRequests: [link("open")] });
    const standbySecond = thread({ id: "c" });
    const needsYou = thread({ id: "d", hasPendingUserInput: true });

    const groups = groupThreadsByWorkState([standbyFirst, waiting, standbySecond, needsYou]);

    expect(groups.map((group) => group.state)).toEqual(["needsYou", "waitingPr", "standby"]);
    expect(groups[2]?.threads).toEqual([standbyFirst, standbySecond]);
  });
});

describe("pull request title suffix", () => {
  it("waits on a PR while the title carries its number", () => {
    expect(resolveThreadWorkState(thread({ title: "GPP - Batch signing (PR 312)" }))).toBe(
      "waitingPr",
    );
  });

  it("keeps waiting on a PR of unknown state while the suffix is there", () => {
    expect(resolveThreadWorkState(thread({ pullRequests: [link(null)], title: "X (PR 7)" }))).toBe(
      "waitingPr",
    );
  });

  it("leaves the wait once the suffix is gone", () => {
    expect(resolveThreadWorkState(thread({ title: "GPP - Batch signing" }))).toBe("standby");
  });

  it("only reads the suffix at the end of the title", () => {
    expect(hasPrTitleSuffix("Fix (PR 12) rebase")).toBe(false);
    expect(hasPrTitleSuffix("Fix rebase (PR #12) ")).toBe(true);
  });
});

describe("done and idle time", () => {
  it("calls a settled thread done even with a PR title", () => {
    expect(
      resolveThreadWorkState(thread({ settledAt: "2026-12-01T00:00:00Z", title: "X (PR 1)" })),
    ).toBe("done");
  });

  it("counts whole days since the last activity", () => {
    const now = Date.parse("2026-12-21T12:00:00Z");
    expect(idleDays({ updatedAt: "2026-12-18T11:00:00Z" }, now)).toBe(3);
    expect(
      idleDays(
        {
          updatedAt: "2026-12-21T11:00:00Z",
          latestRun: { startedAt: null, completedAt: "2026-12-16T11:00:00Z" },
        },
        now,
      ),
    ).toBe(5);
    expect(idleDays({}, now)).toBeNull();
  });
});
