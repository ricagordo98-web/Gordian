import { useGT } from "gt-react";

import { SettingsPageContainer, SettingsSection } from "./settingsLayout";
import { SidebarLookRow } from "./SidebarLookRow";
import { WorkStateColorsRow } from "./WorkStateColorsRow";

export function GordianSettingsPanel() {
  const gt = useGT();
  return (
    <SettingsPageContainer>
      <SettingsSection id="gordian-threads" title={gt`Threads`}>
        <SidebarLookRow />
        <WorkStateColorsRow />
      </SettingsSection>
    </SettingsPageContainer>
  );
}
