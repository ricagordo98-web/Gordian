import { msg, part, plural, useMessages } from "gt-react";
import { ScrollTextIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { useNowMinute } from "~/hooks/useNowMinute";
import { cn } from "~/lib/utils";
import {
  idleDays,
  resolveNextAction,
  resolveThreadWorkState,
  type NextAction,
} from "./threadWorkState";
import { useWorkStateColorClasses } from "./workStateColors";

const NEXT_ACTION_LABELS = {
  approve: msg({ context: "next step for a thread, short" })`Approve`,
  answer: msg({ context: "next step for a thread, short" })`Answer`,
  reviewPlan: msg({ context: "next step for a thread, short" })`Review plan`,
  respond: msg({ context: "next step for a thread, short" })`Respond`,
  fix: msg({ context: "next step for a thread, short" })`Fix`,
  waitForLimit: msg({ context: "next step for a thread, short" })`Limit reached`,
} as const;
const MERGED_LABEL = msg({ context: "a thread's pull request was merged" })`PR merged`;

function nextActionLabel(action: NextAction, resolve: ReturnType<typeof useMessages>): string {
  if (action.kind === "reviewPr") {
    return action.number === null
      ? resolve(msg({ context: "next step for a thread, short" })`Review PR`)
      : resolve(msg({ context: "next step for a thread, short" })`Review PR ${action.number}`);
  }
  return resolve(NEXT_ACTION_LABELS[action.kind]);
}

type DecorThread = Parameters<typeof resolveThreadWorkState>[0];

interface ThreadWorkStateDecor {
  /** Background tint and the call-out ring for a pull request left waiting too long. */
  readonly surfaceClassName: string | false;
  /** The state's colored edge, drawn inside the row surface. */
  readonly bar: ReactNode;
  /** How long the thread has waited, once it has idled a day. */
  readonly staleBadge: ReactNode;
  /** What the user has to do next, or that the pull request is merged and ready to settle. */
  readonly actionBadge: ReactNode;
  /** Marks that hovering the row opens a summary; always shown while the thread needs the user. */
  readonly summaryIcon: ReactNode;
}

/** Colors one sidebar thread row by where the thread stands: working, waiting on a PR, done… */
export function useThreadWorkStateDecor(
  thread: DecorThread,
  options: { readonly tintBackground: boolean; readonly dimWhenIdle: boolean },
): ThreadWorkStateDecor {
  const m = useMessages();
  const state = resolveThreadWorkState(thread);
  const color = useWorkStateColorClasses(state);
  const tintEnabled = useClientSettings((settings) => settings.sidebarWorkStateTint);
  const pulse = useClientSettings((settings) => settings.sidebarWorkingPulse);
  const staleDays = useClientSettings((settings) => settings.sidebarPrStaleDays);
  const nowIso = useNowMinute();
  if (!tintEnabled)
    return {
      surfaceClassName: false,
      bar: null,
      staleBadge: null,
      actionBadge: null,
      summaryIcon: null,
    };

  const waits = state === "waitingPr" || state === "needsYou" || state === "stopped";
  const idle = waits ? idleDays(thread, Date.parse(nowIso)) : null;
  const stale = state === "waitingPr" && idle !== null && staleDays > 0 && idle >= staleDays;
  return {
    surfaceClassName: cn(
      options.tintBackground && color.surface,
      // What needs nothing from the user steps back, so the eye lands on the rest.
      options.dimWhenIdle &&
        (state === "standby" || state === "done") &&
        "opacity-75 hover:opacity-100 focus-within:opacity-100",
    ),
    bar: (
      <span
        aria-hidden
        data-work-state-bar={state}
        className={cn(
          "pointer-events-none absolute inset-y-0 start-0 w-1",
          color.bar,
          state === "working" && pulse && "motion-safe:animate-pulse",
        )}
      />
    ),
    summaryIcon: (
      <ScrollTextIcon
        aria-hidden
        className={cn(
          "size-3 shrink-0 text-sidebar-muted-foreground transition-opacity",
          state === "needsYou" || state === "stopped"
            ? "opacity-70"
            : "opacity-0 group-hover/sidebar-row:opacity-70 group-focus-within/sidebar-row:opacity-70",
        )}
      />
    ),
    actionBadge: (() => {
      const action = resolveNextAction(thread);
      const merged =
        state === "standby" &&
        thread.pullRequests.some((link) => link.snapshot?.state === "merged");
      const label = action ? nextActionLabel(action, m) : merged ? m(MERGED_LABEL) : null;
      return label === null ? null : (
        <span
          className={cn(
            "shrink-0 text-3xs font-semibold",
            merged ? "text-diff-addition-foreground" : color.text,
          )}
        >
          {label}
        </span>
      );
    })(),
    staleBadge:
      idle !== null && idle >= 1 ? (
        <span
          className={cn(
            "shrink-0 text-3xs font-medium tabular-nums",
            stale ? "font-semibold text-warning-foreground" : color.text,
          )}
        >
          {m(
            msg`${plural(
              { count: idle },
              {
                one: part`Waiting ${{ count: idle }} day`,
                other: part`Waiting ${{ count: idle }} days`,
              },
            )}`,
          )}
        </span>
      ) : null,
  };
}
