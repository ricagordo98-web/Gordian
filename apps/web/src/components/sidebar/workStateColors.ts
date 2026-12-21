import { useClientSettings } from "~/hooks/useSettings";
import type { ThreadWorkState } from "./threadWorkState";

export interface WorkStateColorClasses {
  readonly surface: string;
  readonly bar: string;
  readonly text: string;
  readonly ring: string;
}

// Tailwind only emits classes it finds written out whole, so every color spells its own.
export const WORK_STATE_COLOR_CLASSES = {
  gray: {
    surface: "bg-gray-500/18 dark:bg-gray-400/20",
    bar: "bg-gray-500 dark:bg-gray-400",
    text: "text-gray-600 dark:text-gray-300",
    ring: "ring-gray-500/60 dark:ring-gray-400/60",
  },
  red: {
    surface: "bg-red-500/18 dark:bg-red-400/20",
    bar: "bg-red-500 dark:bg-red-400",
    text: "text-red-600 dark:text-red-300",
    ring: "ring-red-500/60 dark:ring-red-400/60",
  },
  orange: {
    surface: "bg-orange-500/18 dark:bg-orange-400/20",
    bar: "bg-orange-500 dark:bg-orange-400",
    text: "text-orange-600 dark:text-orange-300",
    ring: "ring-orange-500/60 dark:ring-orange-400/60",
  },
  amber: {
    surface: "bg-amber-500/18 dark:bg-amber-400/20",
    bar: "bg-amber-500 dark:bg-amber-400",
    text: "text-amber-600 dark:text-amber-300",
    ring: "ring-amber-500/60 dark:ring-amber-400/60",
  },
  yellow: {
    surface: "bg-yellow-500/18 dark:bg-yellow-400/20",
    bar: "bg-yellow-500 dark:bg-yellow-400",
    text: "text-yellow-600 dark:text-yellow-300",
    ring: "ring-yellow-500/60 dark:ring-yellow-400/60",
  },
  lime: {
    surface: "bg-lime-500/18 dark:bg-lime-400/20",
    bar: "bg-lime-500 dark:bg-lime-400",
    text: "text-lime-600 dark:text-lime-300",
    ring: "ring-lime-500/60 dark:ring-lime-400/60",
  },
  green: {
    surface: "bg-green-500/18 dark:bg-green-400/20",
    bar: "bg-green-500 dark:bg-green-400",
    text: "text-green-600 dark:text-green-300",
    ring: "ring-green-500/60 dark:ring-green-400/60",
  },
  emerald: {
    surface: "bg-emerald-500/18 dark:bg-emerald-400/20",
    bar: "bg-emerald-500 dark:bg-emerald-400",
    text: "text-emerald-600 dark:text-emerald-300",
    ring: "ring-emerald-500/60 dark:ring-emerald-400/60",
  },
  teal: {
    surface: "bg-teal-500/18 dark:bg-teal-400/20",
    bar: "bg-teal-500 dark:bg-teal-400",
    text: "text-teal-600 dark:text-teal-300",
    ring: "ring-teal-500/60 dark:ring-teal-400/60",
  },
  cyan: {
    surface: "bg-cyan-500/18 dark:bg-cyan-400/20",
    bar: "bg-cyan-500 dark:bg-cyan-400",
    text: "text-cyan-600 dark:text-cyan-300",
    ring: "ring-cyan-500/60 dark:ring-cyan-400/60",
  },
  sky: {
    surface: "bg-sky-500/18 dark:bg-sky-400/20",
    bar: "bg-sky-500 dark:bg-sky-400",
    text: "text-sky-600 dark:text-sky-300",
    ring: "ring-sky-500/60 dark:ring-sky-400/60",
  },
  blue: {
    surface: "bg-blue-500/18 dark:bg-blue-400/20",
    bar: "bg-blue-500 dark:bg-blue-400",
    text: "text-blue-600 dark:text-blue-300",
    ring: "ring-blue-500/60 dark:ring-blue-400/60",
  },
  indigo: {
    surface: "bg-indigo-500/18 dark:bg-indigo-400/20",
    bar: "bg-indigo-500 dark:bg-indigo-400",
    text: "text-indigo-600 dark:text-indigo-300",
    ring: "ring-indigo-500/60 dark:ring-indigo-400/60",
  },
  violet: {
    surface: "bg-violet-500/18 dark:bg-violet-400/20",
    bar: "bg-violet-500 dark:bg-violet-400",
    text: "text-violet-600 dark:text-violet-300",
    ring: "ring-violet-500/60 dark:ring-violet-400/60",
  },
  purple: {
    surface: "bg-purple-500/18 dark:bg-purple-400/20",
    bar: "bg-purple-500 dark:bg-purple-400",
    text: "text-purple-600 dark:text-purple-300",
    ring: "ring-purple-500/60 dark:ring-purple-400/60",
  },
  fuchsia: {
    surface: "bg-fuchsia-500/18 dark:bg-fuchsia-400/20",
    bar: "bg-fuchsia-500 dark:bg-fuchsia-400",
    text: "text-fuchsia-600 dark:text-fuchsia-300",
    ring: "ring-fuchsia-500/60 dark:ring-fuchsia-400/60",
  },
  pink: {
    surface: "bg-pink-500/18 dark:bg-pink-400/20",
    bar: "bg-pink-500 dark:bg-pink-400",
    text: "text-pink-600 dark:text-pink-300",
    ring: "ring-pink-500/60 dark:ring-pink-400/60",
  },
  rose: {
    surface: "bg-rose-500/18 dark:bg-rose-400/20",
    bar: "bg-rose-500 dark:bg-rose-400",
    text: "text-rose-600 dark:text-rose-300",
    ring: "ring-rose-500/60 dark:ring-rose-400/60",
  },
} as const satisfies Record<string, WorkStateColorClasses>;

export type WorkStateColorName = keyof typeof WORK_STATE_COLOR_CLASSES;

export const WORK_STATE_COLOR_NAMES = Object.keys(WORK_STATE_COLOR_CLASSES) as WorkStateColorName[];

export const DEFAULT_WORK_STATE_COLORS: Record<ThreadWorkState, WorkStateColorName> = {
  needsYou: "amber",
  stopped: "red",
  working: "sky",
  waitingPr: "violet",
  standby: "gray",
  done: "emerald",
};

function isWorkStateColorName(value: string | undefined): value is WorkStateColorName {
  return value !== undefined && value in WORK_STATE_COLOR_CLASSES;
}

export function resolveWorkStateColor(
  overrides: Readonly<Record<string, string>>,
  state: ThreadWorkState,
): WorkStateColorName {
  const chosen = overrides[state];
  return isWorkStateColorName(chosen) ? chosen : DEFAULT_WORK_STATE_COLORS[state];
}

export function useWorkStateColorClasses(state: ThreadWorkState): WorkStateColorClasses {
  const overrides = useClientSettings((settings) => settings.sidebarWorkStateColors);
  return WORK_STATE_COLOR_CLASSES[resolveWorkStateColor(overrides, state)];
}
