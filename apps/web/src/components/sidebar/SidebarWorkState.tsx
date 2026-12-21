import { msg, useMessages } from "gt-react";
import type { KeyboardEvent, MouseEvent } from "react";

import { cn } from "~/lib/utils";
import type { ThreadWorkState } from "./threadWorkState";
import { useWorkStateColorClasses } from "./workStateColors";

export const WORK_STATE_LABELS = {
  needsYou: msg({ context: "thread work state: the agent waits for the user" })`Needs you`,
  working: msg({ context: "thread work state: the agent is running" })`Working`,
  waitingPr: msg({ context: "thread work state: a pull request is open" })`Waiting on PR`,
  standby: msg({ context: "thread work state: idle, no pull request" })`Standby`,
  done: msg({ context: "thread work state: the thread is settled" })`Done`,
} as const;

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

function TodayChip(props: { readonly state: ThreadWorkState; readonly count: number }) {
  const m = useMessages();
  const color = useWorkStateColorClasses(props.state);
  return (
    <span className={cn("flex items-center gap-1 tabular-nums", color.text)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", color.bar)} />
      {props.count} {m(WORK_STATE_LABELS[props.state])}
    </span>
  );
}

/** Where every open thread stands, across all projects, in one line above the list. */
export function SidebarTodayStrip(props: {
  readonly counts: ReadonlyArray<{ readonly state: ThreadWorkState; readonly count: number }>;
}) {
  if (props.counts.length === 0) return null;
  return (
    <div
      data-testid="sidebar-today"
      className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-(--sidebar-row-content-inset) pt-1.5 text-3xs font-medium select-none"
    >
      {props.counts.map(({ state, count }) => (
        <TodayChip key={state} state={state} count={count} />
      ))}
    </div>
  );
}
