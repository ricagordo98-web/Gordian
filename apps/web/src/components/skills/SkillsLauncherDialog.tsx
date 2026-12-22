import type { EnvironmentId, ServerProviderSkill } from "@t3tools/contracts";
import { formatProviderSkillDisplayName } from "@t3tools/shared/inlineSkills";
import { useGT } from "gt-react";
import { PencilIcon, PlusIcon, SearchIcon, ZapIcon } from "lucide-react";
import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

import { cn } from "~/lib/utils";
import { searchProviderSkills } from "../../providerSkillSearch";
import { useSkillsLauncherStore } from "../../skillsLauncherStore";
import { useAtomValue } from "@effect/atom-react";
import { resolveShortcutCommand } from "../../keybindings";
import { primaryServerKeybindingsAtom } from "../../state/server";
import { Badge } from "../ui/badge";
import { Dialog, DialogPopup, DialogTitle } from "../ui/dialog";
import { SkillEditor } from "./SkillEditor";

interface SkillsLauncherDialogProps {
  readonly skills: ReadonlyArray<ServerProviderSkill>;
  /** Why skills cannot start a side chat right now; the list stays visible but is not clickable. */
  readonly disabledReason: string | null;
  readonly onLaunch: (skill: ServerProviderSkill) => void;
  readonly environmentId: EnvironmentId | null;
  readonly cwd: string | null;
  /** Runs after a skill was saved so the skill list can rescan. */
  readonly onSaved: () => void;
}

function isEditableSkill(skill: ServerProviderSkill): boolean {
  const path = skill.path.replaceAll("\\", "/");
  return path.includes("/.claude/skills/") && !path.includes("/plugins/");
}

function SkillsLauncherBody({
  skills,
  disabledReason,
  onLaunch,
  environmentId,
  cwd,
  onSaved,
}: SkillsLauncherDialogProps) {
  const gt = useGT();
  const insert = useSkillsLauncherStore((state) => state.insert);
  const [editing, setEditing] = useState<{ skill: ServerProviderSkill | null } | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const results = searchProviderSkills(skills, query);
  const active = Math.min(activeIndex, Math.max(results.length - 1, 0));
  // A composer only adds the skill to its message, so it needs no side chat.
  const launchable = insert !== null || disabledReason === null;
  const launch = (skill: ServerProviderSkill) => {
    if (insert === null) {
      onLaunch(skill);
      return;
    }
    useSkillsLauncherStore.getState().setOpen(false);
    insert(`$${skill.name} `);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(Math.min(active + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(Math.max(active - 1, 0));
    } else if (event.key === "Enter") {
      const skill = results[active];
      if (skill && launchable) {
        event.preventDefault();
        launch(skill);
      }
    }
  };

  if (editing && environmentId && cwd) {
    return (
      <div className="p-4">
        <SkillEditor
          skill={editing.skill}
          environmentId={environmentId}
          cwd={cwd}
          onBack={() => setEditing(null)}
          onSaved={() => {
            onSaved();
            setEditing(null);
          }}
        />
      </div>
    );
  }
  const canEdit = environmentId !== null && cwd !== null;

  return (
    <>
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={gt`Search skills`}
          aria-label={gt`Search skills`}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <span className="text-xs text-muted-foreground tabular-nums">{results.length}</span>
        {canEdit ? (
          <button
            type="button"
            aria-label={gt`New skill`}
            onClick={() => setEditing({ skill: null })}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <PlusIcon aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      {disabledReason && insert === null ? (
        <p className="border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
          {disabledReason}
        </p>
      ) : null}
      <ul
        role="listbox"
        aria-label={gt`Skills`}
        className="max-h-[min(26rem,60vh)] overflow-y-auto p-2"
      >
        {results.length === 0 ? (
          <li className="px-3 py-8 text-center text-sm text-muted-foreground">
            {gt`No skills found.`}
          </li>
        ) : null}
        {results.map((skill, index) => (
          <li
            key={`${skill.scope ?? ""}:${skill.name}`}
            role="option"
            aria-selected={index === active}
            className="group/skill relative"
          >
            <button
              type="button"
              disabled={!launchable}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => launch(skill)}
              className={cn(
                "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                index === active ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
              )}
            >
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <ZapIcon aria-hidden className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">
                    {formatProviderSkillDisplayName(skill)}
                  </span>
                  {skill.scope ? (
                    <Badge variant="outline" size="sm">
                      {skill.scope}
                    </Badge>
                  ) : null}
                </span>
                {(skill.shortDescription ?? skill.description) ? (
                  <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                    {skill.shortDescription ?? skill.description}
                  </span>
                ) : null}
              </span>
            </button>
            {canEdit && isEditableSkill(skill) ? (
              <button
                type="button"
                aria-label={gt`Edit skill`}
                onClick={() => setEditing({ skill })}
                className="absolute top-2 right-2 inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-background hover:text-foreground focus-visible:opacity-100 group-hover/skill:opacity-100"
              >
                <PencilIcon aria-hidden className="size-3.5" />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between border-t px-4 py-2 text-xs text-muted-foreground">
        <span>
          {insert === null
            ? gt`Opens in a side chat beside this thread.`
            : gt`Adds the skill to your message.`}
        </span>
        <span>{gt`↑ ↓ to move · Enter to launch`}</span>
      </div>
    </>
  );
}

export function SkillsLauncherDialog(props: SkillsLauncherDialogProps) {
  const gt = useGT();
  const open = useSkillsLauncherStore((state) => state.open);
  const setOpen = useSkillsLauncherStore((state) => state.setOpen);
  const registerHost = useSkillsLauncherStore((state) => state.registerHost);
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers this view as a launcher host while mounted
  useEffect(() => registerHost(), [registerHost]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window key listener that opens the launcher
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const command = resolveShortcutCommand(event, keybindings, { platform: navigator.platform });
      if (command !== "thread.openSkills") return;
      event.preventDefault();
      useSkillsLauncherStore.getState().setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keybindings]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPopup className="max-w-xl">
        <DialogTitle className="sr-only">{gt`Skills`}</DialogTitle>
        {open ? <SkillsLauncherBody {...props} /> : null}
      </DialogPopup>
    </Dialog>
  );
}
