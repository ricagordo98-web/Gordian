import { useGT } from "gt-react";

import { SettingsPageContainer, SettingsSection } from "./settingsLayout";
import { SidebarLookRow } from "./SidebarLookRow";
import { ProjectOptionsRows } from "./ProjectOptionsRows";
import { SyncScopeRow } from "./SyncScopeRow";
import { WorkStateColorsRow } from "./WorkStateColorsRow";

export function GordianSettingsPanel() {
  const gt = useGT();
  return (
    <SettingsPageContainer>
      <SettingsSection id="gordian-threads" title={gt`Threads`}>
        <SidebarLookRow />
        <WorkStateColorsRow />
        <SyncScopeRow />
      </SettingsSection>
      <SettingsSection id="gordian-projects" title={gt`Projects`}>
        <ProjectOptionsRows />
      </SettingsSection>
    </SettingsPageContainer>
  );
}
