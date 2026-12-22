import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { useGT, useMessages } from "gt-react";
import { ListChecksIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { cn, randomUUID } from "~/lib/utils";
import { useProjects } from "../../state/entities";
import { useTodoPanelStore } from "../../todoPanelStore";
import { Button } from "../ui/button";
import { Dialog, DialogPopup, DialogTitle } from "../ui/dialog";
import { Switch } from "../ui/switch";
import { ProjectPicker } from "./ProjectPicker";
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
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ListChecksIcon aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold">{gt`Tasks`}</h3>
          <p className="text-xs text-muted-foreground tabular-nums">
            {gt`${{ done: String(doneCount) }} of ${{ total: String(tasks.length) }} done`}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-lg border bg-card p-2.5 focus-within:border-ring">
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={gt`What needs to be done?`}
          aria-label={gt`Add a task`}
          className="min-w-0 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center justify-between gap-2">
          <ProjectPicker projects={projects} selected={project} onSelect={setDraftProject} />
          <Button size="xs" disabled={draft.trim().length === 0} onClick={add}>
            {gt`Add task`}
          </Button>
        </div>
      </div>

      <div role="tablist" className="flex flex-wrap items-center gap-1 rounded-lg bg-muted/40 p-1">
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

      <ul className="flex max-h-[min(26rem,48vh)] flex-col gap-2 overflow-y-auto">
        {visible.length === 0 ? (
          <li className="list-none rounded-lg border border-dashed px-2 py-10 text-center text-sm text-muted-foreground">
            {tasks.length === 0
              ? gt`Nothing to do. Add your first task above.`
              : gt`No tasks here.`}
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

      <div className="flex items-center justify-between gap-3 border-t pt-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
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
      </div>
    </div>
  );
}

export function TaskListDialog() {
  const gt = useGT();
  const open = useTodoPanelStore((state) => state.open);
  const setOpen = useTodoPanelStore((state) => state.setOpen);
  return (
    <>
      <TaskStatusSync />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup className="max-w-2xl">
          <DialogTitle className="sr-only">{gt`Tasks`}</DialogTitle>
          {open ? <TaskListBody /> : null}
        </DialogPopup>
      </Dialog>
    </>
  );
}
