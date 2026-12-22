import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useEffect } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { useThreadShell } from "../../state/entities";
import { type Task, taskStatus, taskStatusFromThread, updateTask } from "./taskModel";

function LinkedTaskSync({
  task,
}: {
  readonly task: Task & { thread: NonNullable<Task["thread"]> };
}) {
  const shell = useThreadShell(scopeThreadRef(task.thread.environmentId, task.thread.threadId));
  const next = shell ? taskStatusFromThread(shell) : null;
  const current = taskStatus(task);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- persists the linked thread's state so it survives the thread being unloaded
  useEffect(() => {
    if (next === null || next === current) return;
    updateTask(task.id, (saved) => ({ ...saved, status: next, done: next === "done" }));
  }, [next, current, task.id]);
  return null;
}

/** Keeps every task that has a thread in step with it, whether or not the task list is open. */
export function TaskStatusSync() {
  const tasks = useClientSettings((settings) => settings.sidebarTodos);
  return tasks.map((task) =>
    task.thread ? <LinkedTaskSync key={task.id} task={{ ...task, thread: task.thread }} /> : null,
  );
}
