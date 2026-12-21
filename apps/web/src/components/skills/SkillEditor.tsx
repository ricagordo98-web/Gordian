import type { EnvironmentId, ServerProviderSkill } from "@t3tools/contracts";
import { executeAtomQuery, squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { useGT } from "gt-react";
import { ArrowLeftIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { appAtomRegistry } from "../../rpc/atomRegistry";
import { projectEnvironment } from "../../state/projects";
import { useAtomCommand } from "../../state/use-atom-command";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

const NEW_SKILL_TEMPLATE = `---
name: my-skill
description: What this skill does and when to use it
---

# Instructions

`;

/** The folder a skill lives in: the parent of its SKILL.md. */
export function skillFolderName(skill: Pick<ServerProviderSkill, "path">): string | null {
  const segments = skill.path.replaceAll("\\", "/").split("/");
  return segments.length >= 2 ? (segments[segments.length - 2] ?? null) : null;
}

interface SkillEditorProps {
  /** The skill to change, or null to create one. */
  readonly skill: ServerProviderSkill | null;
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly onBack: () => void;
  readonly onSaved: () => void;
}

export function SkillEditor({ skill, environmentId, cwd, onBack, onSaved }: SkillEditorProps) {
  const gt = useGT();
  const writeSkill = useAtomCommand(projectEnvironment.writeSkill, { reportFailure: false });
  const [name, setName] = useState(skill ? (skillFolderName(skill) ?? "") : "");
  const [text, setText] = useState(skill ? "" : NEW_SKILL_TEMPLATE);
  const [loading, setLoading] = useState(skill !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [readFailed, setReadFailed] = useState(false);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the skill file once when the editor opens
  useEffect(() => {
    if (!skill) return;
    let cancelled = false;
    void executeAtomQuery(
      appAtomRegistry,
      projectEnvironment.readFile({
        environmentId,
        input: { cwd, relativePath: skill.path },
      }),
      { refresh: true, signal: AbortSignal.timeout(15_000) },
    ).then((result) => {
      if (cancelled) return;
      if (result._tag === "Success" && !result.value.truncated) setText(result.value.contents);
      else setReadFailed(true);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [skill, environmentId, cwd]);

  const trimmedName = name.trim();
  const canSave =
    !loading && !readFailed && !saving && trimmedName.length > 0 && text.trim().length > 0;

  const save = async () => {
    setSaving(true);
    setError(null);
    const result = await writeSkill({
      environmentId,
      input: { name: trimmedName, contents: text, createOnly: skill === null },
    });
    setSaving(false);
    if (result._tag === "Failure") {
      const failure = squashAtomCommandFailure(result);
      setError(failure instanceof Error ? failure.message : gt`Could not save this skill.`);
      return;
    }
    onSaved();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label={gt`Back to skills`} onClick={onBack}>
          <ArrowLeftIcon aria-hidden className="size-4" />
        </Button>
        <h3 className="text-sm font-medium">{skill ? gt`Edit skill` : gt`New skill`}</h3>
      </div>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {gt`Folder name`}
        <Input
          value={name}
          disabled={skill !== null}
          onChange={(event) => setName(event.target.value)}
          placeholder="my-skill"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {gt`SKILL.md file`}
        <Textarea
          value={text}
          disabled={loading}
          onChange={(event) => setText(event.target.value)}
          className="min-h-64"
          spellCheck={false}
        />
      </label>
      {readFailed ? (
        <p className="text-xs text-destructive-foreground">{gt`Could not read this skill, so it cannot be edited here.`}</p>
      ) : null}
      {error ? <p className="text-xs text-destructive-foreground">{error}</p> : null}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {gt`Saved in your personal skills folder.`}
        </span>
        <Button disabled={!canSave} onClick={() => void save()}>
          {saving ? gt`Saving…` : gt`Save`}
        </Button>
      </div>
    </div>
  );
}
