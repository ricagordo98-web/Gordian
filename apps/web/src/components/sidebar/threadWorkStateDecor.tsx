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
  /** How long the pull request has waited, once it passes the configured days. */
  readonly staleBadge: ReactNode;
  /** Marks that hovering the row opens a summary; always shown while the thread needs the user. */
  readonly summaryIcon: ReactNode;
}

/** Colors one sidebar thread row by where the thread stands: working, waiting on a PR, done… */
export function useThreadWorkStateDecor(
  thread: DecorThread,
  options: { readonly tintBackground: boolean },
): ThreadWorkStateDecor {
  const m = useMessages();
  const state = resolveThreadWorkState(thread);
  const color = useWorkStateColorClasses(state);
  const tintEnabled = useClientSettings((settings) => settings.sidebarWorkStateTint);
  const pulse = useClientSettings((settings) => settings.sidebarWorkingPulse);
  const staleDays = useClientSettings((settings) => settings.sidebarPrStaleDays);
  const nowIso = useNowMinute();
  if (!tintEnabled)
    return { surfaceClassName: false, bar: null, staleBadge: null, summaryIcon: null };

  const waits = state === "waitingPr" || state === "needsYou";
  const idle = waits ? idleDays(thread, Date.parse(nowIso)) : null;
  const stale = state === "waitingPr" && idle !== null && staleDays > 0 && idle >= staleDays;
  return {
    surfaceClassName: cn(options.tintBackground && color.surface),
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
          state === "needsYou"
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
