import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { useNavigate } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";
import { PlayIcon } from "lucide-react";
import { useState } from "react";

import { useEnvironmentSettings } from "~/hooks/useSettings";
import { newMessageId, newThreadId } from "~/lib/utils";
import { deriveProviderInstanceEntries } from "../../providerInstances";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../../state/server";
import { threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { vcsEnvironment } from "../../state/vcs";
import { buildThreadRouteParams } from "../../threadRoutes";
import { useTodoPanelStore } from "../../todoPanelStore";
import { DEFAULT_INTERACTION_MODE } from "../../types";
import { scheduledTaskDefaultModel } from "../settings/scheduledTasksSettings.logic";
import { Button } from "../ui/button";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { type Task, updateTask } from "./taskModel";

const MAX_TITLE_LENGTH = 80;

/** What Claude receives: the task, plus how to keep the task's state up to date. */
function taskPrompt(text: string): string {
  // oxlint-disable-next-line t3code/no-untranslated-copy -- instructions for the agent, not interface copy
  return `${text}

Esta mensagem vem de uma tarefa do Gordian, que segue o estado deste thread:
- Se abrires um pull request, acrescenta «(PR <número>)» ao fim do título do thread.
- Quando o trabalho estiver mesmo concluído (PR concluído, ou tarefa sem PR já entregue), marca o thread como Done (t3_thread_organize, action "settle"). Se precisares de resposta ou validação minha, não marques.`;
}

interface StartTaskButtonProps {
  readonly task: Task;
  readonly project: EnvironmentProject;
  /** Ignored for a folder that is not a Git repository. */
  readonly newWorktree: boolean;
}

export function StartTaskButton({ task, project, newWorktree }: StartTaskButtonProps) {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const environmentId = project.environmentId;
  const settings = useEnvironmentSettings(environmentId);
  const providers =
    useAtomValue(serverEnvironment.providersValueAtom(environmentId)) ?? EMPTY_SERVER_PROVIDERS;
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, { reportFailure: false });
  const readRefs = useAtomCommand(vcsEnvironment.readRefs, { reportFailure: false });
  const [starting, setStarting] = useState(false);

  const fail = (description: string) => {
    toastManager.add(
      stackedThreadToast({ type: "error", title: gt`Could not start the task`, description }),
    );
  };

  const start = async () => {
    const claude = deriveProviderInstanceEntries(providers).filter(
      (entry) => entry.driverKind === "claudeAgent",
    );
    const modelSelection = scheduledTaskDefaultModel(settings, project, claude);
    if (modelSelection === null) {
      fail(gt`Claude is not available on this machine.`);
      return;
    }
    const projectSettings = resolveProjectSettings(settings, project.id, project).settings;
    let baseBranch: string | null = null;
    if (newWorktree) {
      const refs = await readRefs({ environmentId, input: { cwd: project.workspaceRoot } });
      if (refs._tag === "Failure") {
        fail(thrownErrorMessage(squashAtomCommandFailure(refs), m) ?? gt`An error occurred.`);
        return;
      }
      const list = refs.value.refs;
      baseBranch =
        (list.find((ref) => ref.current) ?? list.find((ref) => ref.isDefault))?.name ?? null;
      if (refs.value.isRepo && baseBranch === null) {
        fail(gt`No branch found to start a worktree from. Turn off the new worktree option.`);
        return;
      }
    }
    const threadId = newThreadId();
    const title = `${project.title} - ${task.text}`.slice(0, MAX_TITLE_LENGTH);
    const createdAt = new Date().toISOString();
    const runtimeMode = projectSettings.defaultRuntimeMode;
    const result = await startTurn({
      environmentId,
      input: {
        threadId,
        message: {
          messageId: newMessageId(),
          role: "user",
          text: taskPrompt(task.text),
          attachments: [],
        },
        modelSelection,
        titleSeed: title,
        runtimeMode,
        interactionMode: DEFAULT_INTERACTION_MODE,
        bootstrap: {
          createThread: {
            projectId: project.id,
            title,
            modelSelection,
            runtimeMode,
            interactionMode: DEFAULT_INTERACTION_MODE,
            branch: baseBranch,
            worktreePath: null,
            createdAt,
          },
          ...(baseBranch === null
            ? {}
            : {
                prepareWorktree: {
                  projectCwd: project.workspaceRoot,
                  baseBranch,
                  requireWorktree: true,
                  ...(projectSettings.newWorktreesStartFromOrigin ? { startFromOrigin: true } : {}),
                },
                runSetupScript: true,
              }),
        },
        createdAt,
      },
    });
    if (result._tag === "Failure") {
      fail(thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`An error occurred.`);
      return;
    }
    updateTask(task.id, (saved) => ({
      ...saved,
      thread: { environmentId, threadId },
      status: "ongoing",
      done: false,
    }));
    toastManager.add({
      type: "success",
      title: gt`Claude is working on it`,
      description: title,
      actionProps: {
        children: gt`Open`,
        onClick: () => {
          useTodoPanelStore.getState().setOpen(false);
          void navigate({
            to: "/$environmentId/$threadId",
            params: buildThreadRouteParams(scopeThreadRef(environmentId, threadId)),
          });
        },
      },
    });
  };

  return (
    <Button
      size="xs"
      disabled={starting}
      onClick={() => {
        setStarting(true);
        void start().finally(() => setStarting(false));
      }}
    >
      <PlayIcon aria-hidden className="size-3" />
      {starting ? gt`Starting…` : gt`Start with Claude`}
    </Button>
  );
}
