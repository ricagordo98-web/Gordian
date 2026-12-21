import type { ServerProviderSkill } from "@t3tools/contracts";
import { formatProviderSkillDisplayName } from "@t3tools/shared/inlineSkills";
import { useGT } from "gt-react";
import { SearchIcon, ZapIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { cn } from "~/lib/utils";
import { searchProviderSkills } from "../../providerSkillSearch";
import { useSkillsLauncherStore } from "../../skillsLauncherStore";
import { Badge } from "../ui/badge";
import { Dialog, DialogPopup, DialogTitle } from "../ui/dialog";

interface SkillsLauncherDialogProps {
  readonly skills: ReadonlyArray<ServerProviderSkill>;
  /** Why skills cannot start a side chat right now; the list stays visible but is not clickable. */
  readonly disabledReason: string | null;
  readonly onLaunch: (skill: ServerProviderSkill) => void;
}

function SkillsLauncherBody({ skills, disabledReason, onLaunch }: SkillsLauncherDialogProps) {
  const gt = useGT();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const results = searchProviderSkills(skills, query);
  const active = Math.min(activeIndex, Math.max(results.length - 1, 0));
  const launchable = disabledReason === null;

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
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
        onLaunch(skill);
      }
    }
  };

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
      </div>
      {disabledReason ? (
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
          >
            <button
              type="button"
              disabled={!launchable}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => onLaunch(skill)}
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
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between border-t px-4 py-2 text-xs text-muted-foreground">
        <span>{gt`Opens in a side chat beside this thread.`}</span>
        <span>{gt`↑ ↓ to move · Enter to launch`}</span>
      </div>
    </>
  );
}

export function SkillsLauncherDialog(props: SkillsLauncherDialogProps) {
  const gt = useGT();
  const open = useSkillsLauncherStore((state) => state.open);
  const setOpen = useSkillsLauncherStore((state) => state.setOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPopup className="max-w-xl">
        <DialogTitle className="sr-only">{gt`Skills`}</DialogTitle>
        {open ? <SkillsLauncherBody {...props} /> : null}
      </DialogPopup>
    </Dialog>
  );
}
