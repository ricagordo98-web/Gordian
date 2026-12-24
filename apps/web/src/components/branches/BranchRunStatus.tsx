import { part, plural, useGT } from "gt-react";
import { CircleCheckIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";

export interface BranchRun {
  readonly action: "push" | "delete";
  readonly targets: ReadonlyArray<{ readonly key: string; readonly name: string }>;
  /** How many targets were handled; the next one is being worked on until the run finishes. */
  readonly done: number;
  readonly failed: ReadonlyArray<string>;
}

/** What a running deletion is doing, then how the push or deletion ended. */
export function BranchRunStatus(props: {
  readonly run: BranchRun;
  readonly onDismiss: () => void;
}) {
  const gt = useGT();
  const { action, targets, done, failed } = props.run;
  const total = targets.length;
  const current = targets[done];
  const count = done - failed.length;
  const running = current !== undefined;
  const hasFailures = failed.length > 0;
  const Icon = hasFailures ? TriangleAlertIcon : CircleCheckIcon;
  return (
    <div className="sticky bottom-6 z-10 rounded-xl bg-popover shadow-lg">
      <div
        className={cn(
          "flex flex-col gap-2 rounded-xl border px-3 py-2",
          running
            ? "border-primary/30 bg-primary/10"
            : hasFailures
              ? "border-warning/30 bg-warning/10"
              : "border-success/30 bg-success/10",
        )}
      >
        <div className="flex min-h-6 items-center gap-2 text-xs">
          {running ? (
            <Spinner size="md" aria-hidden className="shrink-0" />
          ) : (
            <Icon
              aria-hidden
              className={cn(
                "size-4 shrink-0",
                hasFailures ? "text-warning-foreground" : "text-success-foreground",
              )}
            />
          )}
          <span role="status" className="min-w-0 flex-1 truncate font-medium">
            {running
              ? gt`Deleting ${{ branch: current.name }}…`
              : action === "push"
                ? gt`The branch could not be pushed`
                : hasFailures
                  ? gt`${{ deleted: String(count) }} of ${{ total: String(total) }} local branches deleted`
                  : gt`${plural({ count }, { one: part`${{ count }} local branch deleted`, other: part`${{ count }} local branches deleted` })}`}
          </span>
          {running ? (
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {gt`${{ position: String(done + 1) }} of ${{ total: String(total) }}`}
            </span>
          ) : (
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={gt`Dismiss`}
              onClick={props.onDismiss}
            >
              <XIcon aria-hidden />
            </Button>
          )}
        </div>
        {running && total > 1 ? (
          <div
            role="progressbar"
            aria-label={gt`Branch cleanup progress`}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            className="h-1 overflow-hidden rounded-full bg-muted forced-colors:border"
          >
            <div
              className="h-full bg-primary transition-[width] duration-200 forced-colors:bg-[Highlight]"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
        ) : null}
        {!running && hasFailures ? (
          <p className="max-h-24 overflow-y-auto text-xs whitespace-pre-line text-muted-foreground">
            {failed.join("\n")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
