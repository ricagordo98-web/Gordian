import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { useGT, useMessages } from "gt-react";
import { ListChecksIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { cn, randomUUID } from "~/lib/utils";
import { useProjects } from "../../state/entities";
import { useTodoPanelStore } from "../../todoPanelStore";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Switch } from "../ui/switch";
import { ProjectPicker } from "./ProjectPicker";
import { TaskAssistant } from "./TaskAssistant";
import { TaskCard } from "./TaskCard";
import {
  saveTasks,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type TaskStatus,
  taskStatus,
} from "./taskModel";
import { TaskStatusSync } from "./TaskStatusSync";

function TaskListBody() {
  const gt = useGT();
  const m = useMessages();
  const tasks = useClientSettings((settings) => settings.sidebarTodos);
  const projects = useProjects().filter(
    (project) => project.isScratch !== true && project.archivedAt == null,
  );
  const [mode, setMode] = useState<"quick" | "claude">("quick");
  const [draft, setDraft] = useState("");
  const [draftProject, setDraftProject] = useState<EnvironmentProject | null>(null);
  const [filter, setFilter] = useState<TaskStatus | null>(null);
  // On by default, so tasks started together do not edit the same folder.
  const [newWorktree, setNewWorktree] = useState(true);

  // A new task starts on the project of the last one added.
  const lastProject = tasks[0]?.project;
  const project =
    draftProject ??
    projects.find(
      (candidate) =>
        candidate.environmentId === lastProject?.environmentId &&
        candidate.id === lastProject.projectId,
    ) ??
    null;

  const add = () => {
    const text = draft.trim();
    if (text.length === 0) return;
    saveTasks([
      {
        id: randomUUID(),
        text,
        done: false,
        ...(project
          ? { project: { environmentId: project.environmentId, projectId: project.id } }
          : {}),
      },
      ...tasks,
    ]);
    setDraft("");
    setFilter(null);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    add();
  };

  const countOf = (status: TaskStatus) =>
    tasks.filter((task) => taskStatus(task) === status).length;
  const doneCount = countOf("done");
  const visible = TASK_STATUSES.flatMap((status) =>
    filter === null || filter === status ? tasks.filter((task) => taskStatus(task) === status) : [],
  );
  const tabs = [
    { value: null, label: gt`All`, count: tasks.length },
    ...TASK_STATUSES.map((status) => ({
      value: status,
      label: m(TASK_STATUS_LABELS[status]),
      count: countOf(status),
    })),
  ];

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ListChecksIcon aria-hidden className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle>{gt`Tasks`}</DialogTitle>
            <p className="text-xs text-muted-foreground tabular-nums">
              {gt`${{ done: String(doneCount) }} of ${{ total: String(tasks.length) }} done`}
            </p>
          </div>
        </div>
        {tasks.length === 0 ? null : (
          <div aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${(doneCount / tasks.length) * 100}%` }}
            />
          </div>
        )}
      </DialogHeader>
      <DialogPanel>
        <div className="flex gap-4 border-b text-xs font-medium">
          {(
            [
              ["quick", gt`Quick add`],
              ["claude", gt`Ask Claude`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                "-mb-px cursor-pointer border-b-2 pb-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                mode === value
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "claude" ? (
          <TaskAssistant
            projects={projects}
            onAdd={(added) => {
              saveTasks([...added, ...tasks]);
              setFilter(null);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-3 transition-colors focus-within:border-ring">
            <input
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={gt`What needs to be done?`}
              aria-label={gt`Add a task`}
              className="min-w-0 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-muted-foreground"
            />
            <div className="flex items-center justify-between gap-2">
              <ProjectPicker projects={projects} selected={project} onSelect={setDraftProject} />
              <Button size="xs" disabled={draft.trim().length === 0} onClick={add}>
                {gt`Add task`}
              </Button>
            </div>
          </div>
        )}

        <div
          role="tablist"
          className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1"
        >
          {tabs.map((tab) => (
            <button
              key={tab.value ?? "all"}
              type="button"
              role="tab"
              aria-selected={filter === tab.value}
              onClick={() => setFilter(tab.value)}
              className={cn(
                "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                filter === tab.value
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              <span className="tabular-nums opacity-60">{tab.count}</span>
            </button>
          ))}
        </div>

        <ul className="flex flex-col gap-2">
          {visible.length === 0 ? (
            <li className="flex list-none flex-col items-center gap-2 px-4 py-8 text-center">
              <ListChecksIcon aria-hidden className="size-7 text-muted-foreground/50" />
              <span className="text-sm font-medium">
                {tasks.length === 0 ? gt`Nothing to do yet` : gt`No tasks here`}
              </span>
              {tasks.length === 0 ? (
                <span className="max-w-xs text-xs text-muted-foreground">
                  {gt`Write a task, pick its project and let Claude work on it.`}
                </span>
              ) : null}
            </li>
          ) : null}
          {visible.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              projects={projects}
              newWorktree={newWorktree}
              onDelete={() => saveTasks(tasks.filter((item) => item.id !== task.id))}
            />
          ))}
        </ul>
      </DialogPanel>
      <DialogFooter>
        <label className="me-auto flex items-center gap-2 text-xs text-muted-foreground">
          <Switch
            checked={newWorktree}
            onCheckedChange={(checked) => setNewWorktree(Boolean(checked))}
            aria-label={gt`Start tasks in a new worktree`}
          />
          {gt`Start tasks in a new worktree`}
        </label>
        {doneCount > 0 ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => saveTasks(tasks.filter((task) => taskStatus(task) !== "done"))}
          >
            {gt`Clear done`}
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}

export function TaskListDialog() {
  const open = useTodoPanelStore((state) => state.open);
  const setOpen = useTodoPanelStore((state) => state.setOpen);
  return (
    <>
      <TaskStatusSync />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup className="max-w-2xl">{open ? <TaskListBody /> : null}</DialogPopup>
      </Dialog>
    </>
  );
}
