import { useAtomValue } from "@effect/atom-react";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { AgenderState, AgenderUpdateInput, EnvironmentId } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { useEffect, useState } from "react";

import { projectEnvironment } from "../../state/projects";
import { useAtomCommand } from "../../state/use-atom-command";
import { toastManager } from "../ui/toast";

export interface AgenderConnection {
  readonly environmentId: EnvironmentId;
  readonly state: AgenderState;
  readonly canEdit: boolean;
  readonly update: (input: AgenderUpdateInput) => Promise<void>;
  readonly test: () => Promise<void>;
}

/** The environment's Agender connection; null until it is read, or on a server without it. */
export function useAgender(environmentId: EnvironmentId): AgenderConnection | null {
  const gt = useGT();
  const read = useAtomCommand(projectEnvironment.agenderState, { reportFailure: false });
  const save = useAtomCommand(projectEnvironment.updateAgender, { reportFailure: false });
  const check = useAtomCommand(projectEnvironment.testAgender, { reportFailure: false });
  const canEdit = useAtomValue(projectEnvironment.updateAgender.permissionAtom(environmentId));
  const [state, setState] = useState<AgenderState | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads the server's connection when the page opens
  useEffect(() => {
    let current = true;
    void read({ environmentId, input: {} }).then((result) => {
      if (current && result._tag === "Success") setState(result.value);
    });
    return () => {
      current = false;
    };
  }, [environmentId, read]);

  if (state === null) return null;

  const showFailure = (title: string, failure: unknown) =>
    toastManager.add({
      type: "error",
      title,
      ...(failure instanceof Error ? { description: failure.message } : {}),
    });

  return {
    environmentId,
    state,
    canEdit,
    update: async (input) => {
      const result = await save({ environmentId, input });
      if (result._tag === "Success") setState(result.value);
      else showFailure(gt`Agender settings not saved`, squashAtomCommandFailure(result));
    },
    test: async () => {
      const result = await check({ environmentId, input: {} });
      if (result._tag === "Failure") {
        showFailure(gt`Could not connect to Agender`, squashAtomCommandFailure(result));
        return;
      }
      const { projectName } = result.value;
      toastManager.add({
        type: "success",
        title: gt`Connected to Agender`,
        description:
          projectName === null
            ? gt`Entries are created without a project. Choose one in Agender.`
            : gt`Entries go to the project ${{ projectName }}.`,
      });
    },
  };
}
