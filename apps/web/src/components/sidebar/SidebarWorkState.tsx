import { FileTextIcon } from "lucide-react";
import { msg, useGT, useMessages } from "gt-react";
import type { KeyboardEvent, MouseEvent } from "react";

import { cn } from "~/lib/utils";
import type { ThreadWorkState } from "./threadWorkState";
import { useWorkStateColorClasses } from "./workStateColors";

export const WORK_STATE_LABELS = {
  needsYou: msg({ context: "thread work state: the agent waits for the user" })`Needs you`,
  stopped: msg({ context: "thread work state: the run failed or hit a limit" })`Stopped`,
  working: msg({ context: "thread work state: the agent is running" })`Working`,
  waitingPr: msg({ context: "thread work state: a pull request is open" })`Waiting on PR`,
  standby: msg({ context: "thread work state: idle, no pull request" })`Standby`,
  done: msg({ context: "thread work state: the thread is settled" })`Done`,
} as const;

const TODO_LABEL = msg({ context: "sidebar summary: threads that wait on the user" })`To do`;

/** The small heading above one state's threads inside a project folder. */
export function SidebarWorkStateHeader(props: {
  readonly state: ThreadWorkState;
  readonly count: number;
}) {
  const m = useMessages();
  const color = useWorkStateColorClasses(props.state);
  return (
    <li
      data-testid="sidebar-work-state"
      data-work-state={props.state}
      className="mt-1.5 flex list-none items-center gap-1.5 px-(--sidebar-row-content-inset) pb-0.5 text-3xs font-medium tracking-wide uppercase select-none first:mt-0"
    >
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", color.bar)} />
      <span className={color.text}>{m(WORK_STATE_LABELS[props.state])}</span>
      <span className="tabular-nums text-sidebar-muted-foreground">{props.count}</span>
    </li>
  );
}

function SummaryChip(props: {
  readonly state: ThreadWorkState;
  readonly count: number;
  readonly selected: boolean;
  readonly onToggle: ((state: ThreadWorkState) => void) | undefined;
}) {
  const m = useMessages();
  const color = useWorkStateColorClasses(props.state);
  const toggle = props.onToggle;
  return (
    <span
      role={toggle ? "button" : undefined}
      tabIndex={toggle ? 0 : undefined}
      aria-pressed={toggle ? props.selected : undefined}
      data-work-state-chip={props.state}
      className={cn(
        "flex items-center gap-0.5 rounded px-0.5 text-3xs tabular-nums",
        color.text,
        // What waits on the user stays visible on a closed folder.
        (props.state === "needsYou" || props.state === "stopped") &&
          cn("font-semibold", color.surface),
        toggle && "cursor-pointer hover:bg-sidebar-row-hover",
        props.selected && cn("ring-1 ring-inset", color.ring),
      )}
      onClick={
        toggle
          ? (event: MouseEvent) => {
              event.stopPropagation();
              toggle(props.state);
            }
          : undefined
      }
      onKeyDown={
        toggle
          ? (event: KeyboardEvent) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              event.stopPropagation();
              toggle(props.state);
            }
          : undefined
      }
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", color.bar)} />
      {props.count}
      <span className="sr-only">{m(WORK_STATE_LABELS[props.state])}</span>
    </span>
  );
}

/** Counts per state beside a project's name; pressing one shows only that state's threads. */
export function SidebarWorkStateSummary(props: {
  readonly counts: ReadonlyArray<{ readonly state: ThreadWorkState; readonly count: number }>;
  readonly selected?: ThreadWorkState | null;
  readonly onToggle?: ((state: ThreadWorkState) => void) | undefined;
}) {
  if (props.counts.length === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-1">
      {props.counts.map(({ state, count }) => (
        <SummaryChip
          key={state}
          state={state}
          count={count}
          selected={props.selected === state}
          onToggle={props.onToggle}
        />
      ))}
    </span>
  );
}

export type TodayFilter = ThreadWorkState | "todo";

const TODO_STATES: ReadonlySet<ThreadWorkState> = new Set(["needsYou", "stopped"]);

export function todayFilterMatches(filter: TodayFilter, state: ThreadWorkState): boolean {
  return filter === "todo" ? TODO_STATES.has(state) : filter === state;
}

function TodayChip(props: {
  readonly state: ThreadWorkState;
  readonly count: number;
  readonly selected: boolean;
  readonly onPress: () => void;
}) {
  const m = useMessages();
  const color = useWorkStateColorClasses(props.state);
  return (
    <button
      type="button"
      aria-pressed={props.selected}
      onClick={props.onPress}
      className={cn(
        "flex cursor-pointer items-center gap-1 rounded px-1 tabular-nums outline-none hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        color.text,
        props.selected && cn("ring-1 ring-inset", color.ring),
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", color.bar)} />
      {props.count} {m(WORK_STATE_LABELS[props.state])}
    </button>
  );
}

/** Where every open thread stands, across all projects; pressing one narrows the list to it. */
export function SidebarTodayStrip(props: {
  readonly counts: ReadonlyArray<{ readonly state: ThreadWorkState; readonly count: number }>;
  readonly selected: TodayFilter | null;
  readonly onSelect: (filter: TodayFilter | null) => void;
  readonly onOpenReport?: (() => void) | undefined;
}) {
  const m = useMessages();
  const gt = useGT();
  if (props.counts.length === 0) return null;
  const todo = props.counts
    .filter(({ state }) => TODO_STATES.has(state))
    .reduce((sum, { count }) => sum + count, 0);
  const toggle = (filter: TodayFilter) => props.onSelect(props.selected === filter ? null : filter);
  return (
    <div
      data-testid="sidebar-today"
      className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-(--sidebar-row-content-inset) pt-1.5 text-3xs font-medium select-none"
    >
      {todo > 0 ? (
        <button
          type="button"
          aria-pressed={props.selected === "todo"}
          onClick={() => toggle("todo")}
          className={cn(
            "cursor-pointer rounded px-1 font-semibold tabular-nums text-warning-foreground outline-none hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            props.selected === "todo" && "ring-1 ring-inset ring-warning/60",
          )}
        >
          {m(TODO_LABEL)} {todo}
        </button>
      ) : null}
      {props.counts.map(({ state, count }) => (
        <TodayChip
          key={state}
          state={state}
          count={count}
          selected={props.selected === state}
          onPress={() => toggle(state)}
        />
      ))}
      {props.onOpenReport ? (
        <button
          type="button"
          aria-label={gt`Daily report`}
          onClick={props.onOpenReport}
          className="ms-auto inline-flex cursor-pointer items-center gap-1 rounded px-1 text-sidebar-muted-foreground outline-none hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <FileTextIcon aria-hidden className="size-3" />
          {gt`Report`}
        </button>
      ) : null}
    </div>
  );
}
