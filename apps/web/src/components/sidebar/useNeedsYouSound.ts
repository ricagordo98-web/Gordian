import { useEffect, useRef } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { playSnapShotSound } from "~/lib/snapShotSound";
import { resolveThreadWorkState, type ThreadWorkState } from "./threadWorkState";

type SoundThread = Parameters<typeof resolveThreadWorkState>[0];

/** Plays a short sound when a thread that was running stops and now needs the user. */
export function useNeedsYouSound(threads: ReadonlyMap<string, SoundThread>) {
  const enabled = useClientSettings((settings) => settings.sidebarNeedsYouSound);
  const previous = useRef<ReadonlyMap<string, ThreadWorkState> | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- compares thread states between renders to notice the moment one starts needing the user
  useEffect(() => {
    const next = new Map<string, ThreadWorkState>();
    let entered = false;
    for (const [key, thread] of threads) {
      const state = resolveThreadWorkState(thread);
      next.set(key, state);
      if (state === "needsYou" && previous.current?.get(key) === "working") entered = true;
    }
    previous.current = next;
    if (entered && enabled) playSnapShotSound("soft-pop");
  }, [threads, enabled]);
}
