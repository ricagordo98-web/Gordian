import { describe, expect, it } from "vite-plus/test";

import { groupThreadsByWorkState, resolveThreadWorkState } from "./threadWorkState";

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

  it("counts a linked PR whose state is not known yet as open", () => {
    expect(resolveThreadWorkState(thread({ pullRequests: [link(null)] }))).toBe("waitingPr");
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
