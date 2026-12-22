import { useGT } from "gt-react";

import { updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import { projectOptionsKey, resolveProjectOptions } from "../../projectOptions";
import { useProjects } from "../../state/entities";
import { ProjectFavicon } from "../ProjectFavicon";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";

/** Per project: whether its threads offer the pull request close-out, and a Publish button. */
export function ProjectOptionsRows() {
  const gt = useGT();
  const saved = useClientSettings((settings) => settings.sidebarProjectOptions);
  const projects = useProjects()
    .filter((project) => project.isScratch !== true && project.archivedAt == null)
    .toSorted((a, b) => a.title.localeCompare(b.title));
  return (
    <ul className="flex flex-col divide-y">
      {projects.map((project) => {
        const key = projectOptionsKey(project.environmentId, project.id);
        const options = resolveProjectOptions(saved, key);
        const save = (patch: Partial<typeof options>) =>
          void updateClientSettings({
            sidebarProjectOptions: { ...saved, [key]: { ...options, ...patch } },
          });
        return (
          <li key={key} className="flex list-none flex-col gap-2 px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <ProjectFavicon project={project} fallbackProjects={[]} className="size-4" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{project.title}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {project.workspaceRoot}
                  </span>
                </span>
              </span>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                {gt`Pull requests`}
                <Switch
                  checked={options.pullRequests}
                  onCheckedChange={(checked) => save({ pullRequests: Boolean(checked) })}
                  aria-label={gt`${{ project: project.title }} uses pull requests`}
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                {gt`Publish button`}
                <Switch
                  checked={options.publish}
                  onCheckedChange={(checked) => save({ publish: Boolean(checked) })}
                  aria-label={gt`Publish button for ${{ project: project.title }}`}
                />
              </label>
            </div>
            {options.publish ? (
              <Input
                value={options.publishNote}
                onChange={(event) => save({ publishNote: event.target.value })}
                placeholder={gt`How to publish (optional), for example: run Publicar.cmd`}
                aria-label={gt`How to publish ${{ project: project.title }}`}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
