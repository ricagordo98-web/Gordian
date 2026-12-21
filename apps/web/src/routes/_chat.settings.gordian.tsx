import { createFileRoute } from "@tanstack/react-router";
import { GordianSettingsPanel } from "../components/settings/GordianSettingsPanel";

export const Route = createFileRoute("/_chat/settings/gordian")({
  component: GordianSettingsPanel,
});
