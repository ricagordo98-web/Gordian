import { msg } from "gt-react";
import type { ClientSettings } from "@t3tools/contracts/settings";

import { getClientSettings, updateClientSettings } from "~/hooks/useSettings";
import { resolveThreadWorkState, type ThreadWorkState } from "../sidebar/threadWorkState";

export type Task = ClientSettings["sidebarTodos"][number];
export type TaskStatus = NonNullable<Task["status"]>;

export const TASK_STATUSES = ["todo", "ongoing", "pr", "done"] as const;

export const TASK_STATUS_LABELS = {
  todo: msg({ context: "task status: not started" })`To do`,
  ongoing: msg({ context: "task status: a thread is working on it" })`Ongoing`,
  pr: msg({ context: "task status: waiting on a pull request" })`PR`,
  done: msg({ context: "task status: finished" })`Done`,
} as const;

/** The thread state whose configured color each task status borrows. */
export const TASK_STATUS_COLOR_STATE: Record<TaskStatus, ThreadWorkState> = {
  todo: "standby",
  ongoing: "working",
  pr: "waitingPr",
  done: "done",
};

export function taskStatus(task: Task): TaskStatus {
  if (task.done) return "done";
  return task.status ?? "todo";
}

export function taskStatusFromThread(
  thread: Parameters<typeof resolveThreadWorkState>[0],
): TaskStatus {
  const state = resolveThreadWorkState(thread);
  if (state === "done") return "done";
  return state === "waitingPr" ? "pr" : "ongoing";
}

export function saveTasks(tasks: ReadonlyArray<Task>) {
  void updateClientSettings({ sidebarTodos: [...tasks] });
}

/** Changes one task against the latest saved list, so concurrent writers keep each other's edits. */
export function updateTask(id: string, change: (task: Task) => Task) {
  saveTasks(getClientSettings().sidebarTodos.map((task) => (task.id === id ? change(task) : task)));
}
