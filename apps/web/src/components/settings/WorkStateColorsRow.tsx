import { useGT, useMessages } from "gt-react";

import { PROJECT_ICON_COLORS } from "~/projectIconColors";
import { cn } from "~/lib/utils";
import { WORK_STATE_LABELS } from "../sidebar/SidebarWorkState";
import { THREAD_WORK_STATES, type ThreadWorkState } from "../sidebar/threadWorkState";
import {
  DEFAULT_WORK_STATE_COLORS,
  resolveWorkStateColor,
  WORK_STATE_COLOR_NAMES,
} from "../sidebar/workStateColors";
import { NumberField, NumberFieldGroup, NumberFieldInput } from "../ui/number-field";
import { Switch } from "../ui/switch";
import { SettingResetButton, SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

const SWATCH_CLASS_NAME = Object.fromEntries(
  PROJECT_ICON_COLORS.map(({ value, swatchClassName }) => [value, swatchClassName]),
);

function StateColorPicker(props: { readonly state: ThreadWorkState }) {
  const m = useMessages();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const overrides = settings.sidebarWorkStateColors;
  const current = resolveWorkStateColor(overrides, props.state);
  const label = m(WORK_STATE_LABELS[props.state]);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-24 shrink-0 text-xs text-muted-foreground">{label}</span>
      {WORK_STATE_COLOR_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          aria-label={`${label}: ${name}`}
          aria-pressed={name === current}
          onClick={() =>
            updateSettings({
              sidebarWorkStateColors: {
                ...overrides,
                [props.state]: name,
              },
            })
          }
          className={cn(
            "size-4 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            SWATCH_CLASS_NAME[name],
            name === current && "ring-2 ring-inset ring-foreground/70",
          )}
        />
      ))}
    </div>
  );
}

/** Color of each thread state in the sidebar, plus the tint, pulse and waiting-too-long switches. */
export function WorkStateColorsRow() {
  const gt = useGT();
  const searchableSetting = useSearchableSetting();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const customized = THREAD_WORK_STATES.some(
    (state) =>
      resolveWorkStateColor(settings.sidebarWorkStateColors, state) !==
      DEFAULT_WORK_STATE_COLORS[state],
  );
  return (
    <SettingsRow
      {...searchableSetting("work-state-colors")}
      devicePreference
      description={gt`Color each thread row by its state: needs you, working, waiting on a pull request, standby or done.`}
      resetAction={
        customized ? (
          <SettingResetButton
            ariaLabel={gt`Reset thread state colors to default`}
            onClick={() => updateSettings({ sidebarWorkStateColors: {} })}
          />
        ) : null
      }
      control={
        <Switch
          checked={settings.sidebarWorkStateTint}
          onCheckedChange={(checked) => updateSettings({ sidebarWorkStateTint: Boolean(checked) })}
          aria-label={gt`Thread state colors`}
        />
      }
    >
      {settings.sidebarWorkStateTint ? (
        <div className="mt-3 flex flex-col gap-2">
          {THREAD_WORK_STATES.map((state) => (
            <StateColorPicker key={state} state={state} />
          ))}
          <label className="mt-1 flex items-center justify-between gap-3 text-xs text-muted-foreground">
            {gt`Pulse the edge of working threads`}
            <Switch
              checked={settings.sidebarWorkingPulse}
              onCheckedChange={(checked) =>
                updateSettings({ sidebarWorkingPulse: Boolean(checked) })
              }
              aria-label={gt`Pulse working threads`}
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            {gt`Play a sound when a working thread starts needing you`}
            <Switch
              checked={settings.sidebarNeedsYouSound}
              onCheckedChange={(checked) =>
                updateSettings({ sidebarNeedsYouSound: Boolean(checked) })
              }
              aria-label={gt`Sound when a thread needs you`}
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            {gt`Call out a pull request waiting for this many days (0 is off)`}
            <div className="w-20">
              <NumberField
                value={settings.sidebarPrStaleDays}
                min={0}
                max={60}
                onValueChange={(value) =>
                  updateSettings({ sidebarPrStaleDays: Math.max(0, Math.round(value ?? 0)) })
                }
              >
                <NumberFieldGroup>
                  <NumberFieldInput
                    aria-label={gt`Days before a waiting pull request is called out`}
                  />
                </NumberFieldGroup>
              </NumberField>
            </div>
          </label>
        </div>
      ) : null}
    </SettingsRow>
  );
}
