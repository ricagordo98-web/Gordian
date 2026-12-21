import { useGT } from "gt-react";

import { cn } from "~/lib/utils";
import { ProjectFavicon, type ProjectFaviconProject } from "../ProjectFavicon";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export interface ProjectFilterEntry {
  readonly key: string;
  readonly name: string;
  readonly project: ProjectFaviconProject | null;
  readonly fallbacks: ReadonlyArray<ProjectFaviconProject>;
  readonly count: number;
}

/** One icon per project in the flat list; pressing one narrows the list to its threads. */
export function SidebarProjectFilter(props: {
  readonly entries: ReadonlyArray<ProjectFilterEntry>;
  readonly selected: string | null;
  readonly onSelect: (key: string | null) => void;
}) {
  const gt = useGT();
  if (props.entries.length < 2) return null;
  return (
    <div
      data-testid="sidebar-project-filter"
      role="group"
      aria-label={gt`Filter by project`}
      className="flex flex-wrap items-center gap-1 px-(--sidebar-row-content-inset) pt-1.5"
    >
      {props.entries.map((entry) => {
        const selected = props.selected === entry.key;
        return (
          <SharedTooltipTrigger
            key={entry.key}
            render={
              <button
                type="button"
                aria-pressed={selected}
                aria-label={entry.name}
                onClick={() => props.onSelect(selected ? null : entry.key)}
                className={cn(
                  "flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-3xs font-medium text-sidebar-muted-foreground outline-none transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  selected && "bg-sidebar-row-selected text-sidebar-foreground",
                  props.selected !== null && !selected && "opacity-50",
                )}
              />
            }
            label={entry.name}
          >
            {entry.project ? (
              <ProjectFavicon
                project={entry.project}
                fallbackProjects={entry.fallbacks}
                className="size-3.5"
              />
            ) : null}
            <span className="tabular-nums">{entry.count}</span>
          </SharedTooltipTrigger>
        );
      })}
    </div>
  );
}
