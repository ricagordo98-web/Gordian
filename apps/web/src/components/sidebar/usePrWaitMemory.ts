import { useEffect } from "react";

import { updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import { hasPrTitleSuffix, resolveThreadWorkState } from "./threadWorkState";

type MemoryThread = Parameters<typeof resolveThreadWorkState>[0];

/**
 * Remembers the threads that waited on a PR through their "(PR n)" title suffix. Hosts that report
 * no PR state never say when one merges, so a remembered thread that lost the suffix offers to settle.
 */
export function usePrWaitMemory(threads: ReadonlyMap<string, MemoryThread>) {
  const remembered = useClientSettings((settings) => settings.sidebarPrWaitedThreads);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- writes the remembered set to settings when the thread list shows a thread newly waiting or settled
  useEffect(() => {
    const next = new Set(remembered);
    for (const [key, thread] of threads) {
      if (hasPrTitleSuffix(thread.title) && thread.settledAt == null) next.add(key);
      else if (thread.settledAt != null) next.delete(key);
    }
    if (next.size === remembered.length && remembered.every((key) => next.has(key))) return;
    void updateClientSettings({ sidebarPrWaitedThreads: [...next] });
  }, [threads, remembered]);
}
