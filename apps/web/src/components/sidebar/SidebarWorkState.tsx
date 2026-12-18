import { msg, useMessages } from "gt-react";

import { cn } from "~/lib/utils";
import type { ThreadWorkState } from "./threadWorkState";

const LABELS = {
  needsYou: msg({ context: "thread work state: the agent waits for the user" })`Needs you`,
  working: msg({ context: "thread work state: the agent is running" })`Working`,
  waitingPr: msg({ context: "thread work state: a pull request is open" })`Waiting on PR`,
  standby: msg({ context: "thread work state: idle, no pull request" })`Standby`,
} as const;

const DOT_CLASS_NAME = {
  needsYou: "bg-warning",
  working: "bg-info",
  waitingPr: "bg-indigo-500 dark:bg-indigo-300",
  standby: "bg-muted-foreground/50",
} as const satisfies Record<ThreadWorkState, string>;

const TEXT_CLASS_NAME = {
  needsYou: "text-warning-foreground",
  working: "text-info-foreground",
  waitingPr: "text-indigo-600 dark:text-indigo-300",
  standby: "text-sidebar-muted-foreground",
} as const satisfies Record<ThreadWorkState, string>;

/** The small heading above one state's threads inside a project folder. */
export function SidebarWorkStateHeader(props: {
  readonly state: ThreadWorkState;
  readonly count: number;
}) {
  const m = useMessages();
  return (
    <li
      data-testid="sidebar-work-state"
      data-work-state={props.state}
      className="mt-1.5 flex list-none items-center gap-1.5 px-(--sidebar-row-content-inset) pb-0.5 text-3xs font-medium tracking-wide uppercase select-none first:mt-0"
    >
      <span
        aria-hidden
        className={cn("size-1.5 shrink-0 rounded-full", DOT_CLASS_NAME[props.state])}
      />
      <span className={TEXT_CLASS_NAME[props.state]}>{m(LABELS[props.state])}</span>
      <span className="tabular-nums text-sidebar-muted-foreground">{props.count}</span>
    </li>
  );
}

/** Counts per state beside a project's name, so a closed folder still tells where its threads stand. */
export function SidebarWorkStateSummary(props: {
  readonly counts: ReadonlyArray<{ readonly state: ThreadWorkState; readonly count: number }>;
}) {
  const m = useMessages();
  if (props.counts.length === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {props.counts.map(({ state, count }) => (
        <span
          key={state}
          className={cn("flex items-center gap-0.5 text-3xs tabular-nums", TEXT_CLASS_NAME[state])}
        >
          <span aria-hidden className={cn("size-1.5 rounded-full", DOT_CLASS_NAME[state])} />
          {count}
          <span className="sr-only">{m(LABELS[state])}</span>
        </span>
      ))}
    </span>
  );
}
