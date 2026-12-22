import type { EnvironmentProject } from "@t3tools/client-runtime/state/shell";
import { useGT } from "gt-react";
import { ChevronDownIcon, FolderIcon } from "lucide-react";

import { ProjectFavicon } from "../ProjectFavicon";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";

interface ProjectPickerProps {
  readonly projects: ReadonlyArray<EnvironmentProject>;
  readonly selected: EnvironmentProject | null;
  readonly disabled?: boolean | undefined;
  readonly onSelect: (project: EnvironmentProject) => void;
}

function ProjectIcon({ project }: { readonly project: EnvironmentProject | null }) {
  return project ? (
    <ProjectFavicon project={project} fallbackProjects={[]} className="size-3.5" />
  ) : (
    <FolderIcon aria-hidden className="size-3.5" />
  );
}

export function ProjectPicker({ projects, selected, disabled, onSelect }: ProjectPickerProps) {
  const gt = useGT();
  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            aria-label={gt`Project`}
            className="inline-flex max-w-44 cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-default disabled:hover:bg-transparent"
          />
        }
      >
        <ProjectIcon project={selected} />
        <span className="truncate">{selected?.title ?? gt`Pick a project`}</span>
        {disabled ? null : <ChevronDownIcon aria-hidden className="size-3 shrink-0" />}
      </MenuTrigger>
      <MenuPopup>
        {projects.map((project) => (
          <MenuItem
            key={`${project.environmentId}:${project.id}`}
            onClick={() => onSelect(project)}
          >
            <ProjectIcon project={project} />
            <span className="truncate">{project.title}</span>
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
