import { useAtomValue } from "@effect/atom-react";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId } from "@t3tools/contracts";
import { useGT, useMessages } from "gt-react";
import { ArrowUpIcon, XIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { useEnvironmentSettings } from "~/hooks/useSettings";
import { randomUUID } from "~/lib/utils";
import { deriveProviderInstanceEntries } from "../../providerInstances";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { projectEnvironment } from "../../state/projects";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { scheduledTaskDefaultModel } from "../settings/scheduledTasksSettings.logic";
import { Button } from "../ui/button";
import { ProjectPicker } from "./ProjectPicker";
import type { Task } from "./taskModel";

interface Proposal {
  readonly id: string;
  readonly text: string;
  readonly project: EnvironmentProject | null;
}

interface TaskAssistantProps {
  readonly projects: ReadonlyArray<EnvironmentProject>;
  readonly onAdd: (tasks: ReadonlyArray<Task>) => void;
}

function AssistantChat({
  environmentId,
  projects,
  onAdd,
}: TaskAssistantProps & { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const m = useMessages();
  const settings = useEnvironmentSettings(environmentId);
  const providers =
    useAtomValue(serverEnvironment.providersValueAtom(environmentId)) ?? EMPTY_SERVER_PROVIDERS;
  const extract = useAtomCommand(projectEnvironment.extractTasks, { reportFailure: false });
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ReadonlyArray<string>>([]);
  const [proposals, setProposals] = useState<ReadonlyArray<Proposal>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const text = draft.trim();
    if (text.length === 0 || busy) return;
    const modelSelection = scheduledTaskDefaultModel(
      settings,
      null,
      deriveProviderInstanceEntries(providers).filter(
        (entry) => entry.driverKind === "claudeAgent",
      ),
    );
    if (modelSelection === null) {
      setError(gt`Claude is not available on this machine.`);
      return;
    }
    const nextMessages = [...messages, text];
    setBusy(true);
    setError(null);
    const result = await extract({
      environmentId,
      input: {
        messages: nextMessages.slice(-20),
        proposal: proposals.map((proposal) => ({
          text: proposal.text,
          project: proposal.project?.title ?? "",
        })),
        projects: [...new Set(projects.map((project) => project.title))],
        modelSelection,
      },
    });
    setBusy(false);
    if (result._tag === "Failure") {
      setError(
        thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt`Could not create tasks.`,
      );
      return;
    }
    setMessages(nextMessages);
    setDraft("");
    setProposals(
      result.value.tasks.map((task) => ({
        id: randomUUID(),
        text: task.text,
        project: projects.find((project) => project.title === task.project) ?? null,
      })),
    );
    if (result.value.tasks.length === 0) setError(gt`No tasks found in that text.`);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send();
  };
  const change = (id: string, patch: Partial<Proposal>) =>
    setProposals(
      proposals.map((proposal) => (proposal.id === id ? { ...proposal, ...patch } : proposal)),
    );
  const addable = proposals.filter((proposal) => proposal.text.trim().length > 0);

  return (
    <div className="flex flex-col gap-3">
      {messages.map((message, index) => (
        <p
          // oxlint-disable-next-line react/no-array-index-key -- messages are only appended
          key={index}
          className="ms-auto line-clamp-3 max-w-[85%] rounded-xl bg-primary/10 px-3 py-2 text-sm whitespace-pre-wrap"
        >
          {message}
        </p>
      ))}

      {proposals.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border bg-card p-3">
          <p className="text-xs font-medium text-muted-foreground">{gt`Review before adding`}</p>
          {proposals.map((proposal) => (
            <div key={proposal.id} className="flex items-center gap-2">
              <input
                value={proposal.text}
                onChange={(event) => change(proposal.id, { text: event.target.value })}
                aria-label={gt`Task`}
                className="min-w-0 flex-1 rounded-md border bg-transparent px-2 py-1 text-sm outline-none focus:border-ring"
              />
              <ProjectPicker
                projects={projects}
                selected={proposal.project}
                onSelect={(project) => change(proposal.id, { project })}
              />
              <button
                type="button"
                aria-label={gt`Remove task`}
                onClick={() => setProposals(proposals.filter((item) => item.id !== proposal.id))}
                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <XIcon aria-hidden className="size-3.5" />
              </button>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-1">
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setProposals([]);
                setMessages([]);
              }}
            >
              {gt`Discard`}
            </Button>
            <Button
              size="xs"
              disabled={busy || addable.length === 0}
              onClick={() => {
                onAdd(
                  addable.map((proposal) => ({
                    id: proposal.id,
                    text: proposal.text.trim(),
                    done: false,
                    ...(proposal.project
                      ? {
                          project: {
                            environmentId: proposal.project.environmentId,
                            projectId: proposal.project.id,
                          },
                        }
                      : {}),
                  })),
                );
                setProposals([]);
                setMessages([]);
              }}
            >
              {gt`Add tasks (${{ count: String(addable.length) }})`}
            </Button>
          </div>
        </div>
      ) : null}

      {busy ? (
        <p className="animate-pulse text-xs text-muted-foreground">{gt`Claude is reading…`}</p>
      ) : null}
      {error ? <p className="text-xs text-destructive-foreground">{error}</p> : null}

      <div className="flex items-end gap-2 rounded-xl border bg-muted/40 p-3 transition-colors focus-within:border-ring">
        <textarea
          autoFocus
          rows={proposals.length > 0 ? 1 : 4}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            proposals.length > 0
              ? gt`Ask for changes, for example: merge the first two`
              : gt`Paste notes or an email. Claude finds the tasks.`
          }
          aria-label={gt`Message to Claude`}
          className="min-w-0 flex-1 resize-none bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
        />
        <Button
          size="icon-sm"
          aria-label={gt`Send`}
          disabled={busy || draft.trim().length === 0}
          onClick={() => void send()}
        >
          <ArrowUpIcon aria-hidden />
        </Button>
      </div>
    </div>
  );
}

/** A small chat, kept only while the task list is open, that turns free text into tasks. */
export function TaskAssistant(props: TaskAssistantProps) {
  const environmentId = usePrimaryEnvironmentId();
  return environmentId ? <AssistantChat environmentId={environmentId} {...props} /> : null;
}
