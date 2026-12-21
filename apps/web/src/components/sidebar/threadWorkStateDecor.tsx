import { msg, part, plural, useMessages } from "gt-react";
import { ScrollTextIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { useNowMinute } from "~/hooks/useNowMinute";
import { cn } from "~/lib/utils";
import { idleDays, resolveThreadWorkState } from "./threadWorkState";
import { useWorkStateColorClasses } from "./workStateColors";

type DecorThread = Parameters<typeof resolveThreadWorkState>[0];

interface ThreadWorkStateDecor {
  /** Background tint and the call-out ring for a pull request left waiting too long. */
  readonly surfaceClassName: string | false;
  /** The state's colored edge, drawn inside the row surface. */
  readonly bar: ReactNode;
  /** A small dot in the state color, standing in for the status label in the flat list. */
  readonly stateDot: ReactNode;
  /** A border in the state color around the open or selected row; its inside is left alone. */
  readonly selectionRing: ReactNode;
  /** How long the thread has waited, once it has idled a day. */
  readonly staleBadge: ReactNode;
  /** Marks that hovering the row opens a summary; always shown while the thread needs the user. */
  readonly summaryIcon: ReactNode;
}

/** Colors one sidebar thread row by where the thread stands: working, waiting on a PR, done… */
export function useThreadWorkStateDecor(
  thread: DecorThread,
  options: {
    readonly tintBackground: boolean;
    readonly dimWhenIdle: boolean;
    readonly selected: boolean;
    /** Also washes the selected row in the state color; only the flat Gordian list uses it. */
    readonly glow?: boolean;
  },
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
      selectionRing: null,
      stateDot: null,
      staleBadge: null,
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
    stateDot: (
      <span
        aria-hidden
        data-work-state-dot={state}
        className={cn(
          "size-2 shrink-0 rounded-full",
          color.bar,
          state === "working" && pulse && "motion-safe:animate-pulse",
        )}
      />
    ),
    selectionRing: options.selected ? (
      <span
        aria-hidden
        data-work-state-ring={state}
        className={cn(
          "pointer-events-none absolute inset-0 z-10 rounded-md ring-2 ring-inset",
          color.ring,
          options.glow && color.surface,
        )}
      />
    ) : null,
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
