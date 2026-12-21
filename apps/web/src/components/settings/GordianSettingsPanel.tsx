import { useGT } from "gt-react";

import { SettingsPageContainer, SettingsSection } from "./settingsLayout";
import { WorkStateColorsRow } from "./WorkStateColorsRow";

export function GordianSettingsPanel() {
  const gt = useGT();
  return (
    <SettingsPageContainer>
      <SettingsSection id="gordian-threads" title={gt`Threads`}>
        <WorkStateColorsRow />
      </SettingsSection>
    </SettingsPageContainer>
  );
}
