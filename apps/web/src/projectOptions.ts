import type { ClientSettings } from "@t3tools/contracts/settings";

export interface ProjectOptions {
  /** The project's work goes through pull requests, so its threads offer the close-out flow. */
  readonly pullRequests: boolean;
  readonly publish: boolean;
  readonly publishNote: string;
}

export function projectOptionsKey(environmentId: string, projectId: string): string {
  return `${environmentId}:${projectId}`;
}

export function resolveProjectOptions(
  saved: ClientSettings["sidebarProjectOptions"],
  key: string | null,
): ProjectOptions {
  const options = key === null ? undefined : saved[key];
  return {
    pullRequests: options?.pullRequests ?? true,
    publish: options?.publish ?? false,
    publishNote: options?.publishNote ?? "",
  };
}
