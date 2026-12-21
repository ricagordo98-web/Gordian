import { useGT } from "gt-react";

import { cn } from "~/lib/utils";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

const LOOKS = ["original", "gordian"] as const;

/** Chooses between the original grouped sidebar and the flat Gordian list. */
export function SidebarLookRow() {
  const gt = useGT();
  const searchableSetting = useSearchableSetting();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const labels = { original: gt`Original look`, gordian: gt`Gordian look` };
  return (
    <SettingsRow
      {...searchableSetting("sidebar-look")}
      devicePreference
      description={gt`Original groups threads under each project. Gordian lists every thread in one list by state, with its project on the same line.`}
      control={
        <div
          role="radiogroup"
          aria-label={gt`Sidebar look`}
          className="inline-flex rounded-lg border bg-muted/40 p-0.5"
        >
          {LOOKS.map((look) => (
            <button
              key={look}
              type="button"
              role="radio"
              aria-checked={settings.sidebarLook === look}
              onClick={() => updateSettings({ sidebarLook: look })}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                settings.sidebarLook === look
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {labels[look]}
            </button>
          ))}
        </div>
      }
    />
  );
}
