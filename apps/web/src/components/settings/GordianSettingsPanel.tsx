import type { EnvironmentId } from "@t3tools/contracts";
import { useGT } from "gt-react";

import { usePrimaryEnvironmentId } from "../../state/environments";
import { AgenderSection } from "./AgenderSection";
import { SettingsPageContainer, SettingsSection } from "./settingsLayout";
import { SidebarLookRow } from "./SidebarLookRow";
import { ProjectOptionsRows } from "./ProjectOptionsRows";
import { SyncScopeRow } from "./SyncScopeRow";
import { useAgender } from "./useAgender";
import { WorkStateColorsRow } from "./WorkStateColorsRow";

export function GordianSettingsPanel() {
  const gt = useGT();
  const environmentId = usePrimaryEnvironmentId();
  return (
    <SettingsPageContainer>
      <SettingsSection id="gordian-threads" title={gt`Threads`}>
        <SidebarLookRow />
        <WorkStateColorsRow />
        <SyncScopeRow />
      </SettingsSection>
      {environmentId === null ? (
        <SettingsSection id="gordian-projects" title={gt`Projects`}>
          <ProjectOptionsRows agender={null} />
        </SettingsSection>
      ) : (
        <ProjectSections key={environmentId} environmentId={environmentId} />
      )}
    </SettingsPageContainer>
  );
}

function ProjectSections({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const agender = useAgender(environmentId);
  return (
    <>
      <SettingsSection id="gordian-projects" title={gt`Projects`}>
        <ProjectOptionsRows agender={agender} />
      </SettingsSection>
      {agender ? <AgenderSection agender={agender} /> : null}
    </>
  );
}
