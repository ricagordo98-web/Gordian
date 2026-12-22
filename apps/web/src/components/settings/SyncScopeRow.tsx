import { useGT } from "gt-react";

import { updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import { cn } from "~/lib/utils";
import { SettingsRow } from "./settingsLayout";

const SCOPES = ["current", "all"] as const;

/** Which repositories the Sync button in the Workspace section updates. */
export function SyncScopeRow() {
  const gt = useGT();
  const scope = useClientSettings((settings) => settings.sidebarSyncScope);
  const labels = { current: gt`Current project`, all: gt`All projects` };
  return (
    <SettingsRow
      title={gt`Sync button`}
      devicePreference
      description={gt`Which repositories get their development and main branches pulled. Only fast-forwards, never over uncommitted changes.`}
      control={
        <div
          role="radiogroup"
          aria-label={gt`Sync button`}
          className="inline-flex rounded-lg border bg-muted/40 p-0.5"
        >
          {SCOPES.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scope === value}
              onClick={() => void updateClientSettings({ sidebarSyncScope: value })}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                scope === value
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {labels[value]}
            </button>
          ))}
        </div>
      }
    />
  );
}
