import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { useNavigate } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";
import { ArrowUpRightIcon, CheckIcon, Trash2Icon, UnlinkIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { buildThreadRouteParams } from "../../threadRoutes";
import { useTodoPanelStore } from "../../todoPanelStore";
import { useWorkStateColorClasses } from "../sidebar/workStateColors";
import { Button } from "../ui/button";
import { ProjectPicker } from "./ProjectPicker";
import { StartTaskButton } from "./StartTaskButton";
import {
  type Task,
  TASK_STATUS_COLOR_STATE,
  TASK_STATUS_LABELS,
  taskStatus,
  updateTask,
} from "./taskModel";

const ICON_BUTTON_CLASS_NAME =
  "inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity outline-none hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring group-hover/task:opacity-100";

interface TaskCardProps {
  readonly task: Task;
  readonly projects: ReadonlyArray<EnvironmentProject>;
  readonly newWorktree: boolean;
  readonly onDelete: () => void;
}

export function TaskCard({ task, projects, newWorktree, onDelete }: TaskCardProps) {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const status = taskStatus(task);
  const color = useWorkStateColorClasses(TASK_STATUS_COLOR_STATE[status]);
  const project =
    projects.find(
      (candidate) =>
        candidate.environmentId === task.project?.environmentId &&
        candidate.id === task.project.projectId,
    ) ?? null;
  const thread = task.thread;

  return (
    <li
      data-testid="task-card"
      className="group/task relative flex list-none flex-col gap-2 overflow-hidden rounded-lg border bg-card py-2.5 pe-2.5 ps-4 transition-colors hover:border-foreground/20"
    >
      <span aria-hidden className={cn("absolute inset-y-0 start-0 w-1", color.bar)} />
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={status === "done"}
          aria-label={task.text}
          disabled={thread !== undefined}
          onClick={() =>
            updateTask(task.id, (saved) => ({
              ...saved,
              done: status !== "done",
              status: status === "done" ? "todo" : "done",
            }))
          }
          className={cn(
            "mt-0.5 flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-full border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-default",
            status === "done"
              ? "border-transparent bg-primary text-primary-foreground"
              : "border-muted-foreground/50 enabled:hover:border-foreground",
          )}
        >
          {status === "done" ? <CheckIcon aria-hidden className="size-3" /> : null}
        </button>
        <span
          className={cn(
            "min-w-0 flex-1 text-sm font-medium break-words",
            status === "done" && "text-muted-foreground line-through",
          )}
        >
          {task.text}
        </span>
        {thread ? (
          <button
            type="button"
            aria-label={gt`Unlink thread`}
            onClick={() =>
              updateTask(task.id, ({ thread: _thread, ...saved }) => ({
                ...saved,
                done: false,
                status: "todo",
              }))
            }
            className={ICON_BUTTON_CLASS_NAME}
          >
            <UnlinkIcon aria-hidden className="size-3.5" />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={gt`Delete task`}
          onClick={onDelete}
          className={ICON_BUTTON_CLASS_NAME}
        >
          <Trash2Icon aria-hidden className="size-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 ps-7">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-3xs font-semibold tracking-wide uppercase",
            color.surface,
            color.text,
          )}
        >
          {m(TASK_STATUS_LABELS[status])}
        </span>
        <ProjectPicker
          projects={projects}
          selected={project}
          disabled={thread !== undefined}
          onSelect={(next) =>
            updateTask(task.id, (saved) => ({
              ...saved,
              project: { environmentId: next.environmentId, projectId: next.id },
            }))
          }
        />
        <span className="ms-auto">
          {thread ? (
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                useTodoPanelStore.getState().setOpen(false);
                void navigate({
                  to: "/$environmentId/$threadId",
                  params: buildThreadRouteParams(
                    scopeThreadRef(thread.environmentId, thread.threadId),
                  ),
                });
              }}
            >
              {gt`Open thread`}
              <ArrowUpRightIcon aria-hidden className="size-3" />
            </Button>
          ) : status === "done" ? null : project ? (
            <StartTaskButton task={task} project={project} newWorktree={newWorktree} />
          ) : (
            <span className="text-xs text-muted-foreground">{gt`Pick a project to start`}</span>
          )}
        </span>
      </div>
    </li>
  );
}
