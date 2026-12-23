import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, RepositoryState } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { CircleCheckIcon, CircleDashedIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { useCloseThreadStore } from "../../closeThreadStore";
import { projectEnvironment } from "../../state/projects";
import { useAtomCommand } from "../../state/use-atom-command";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";

interface Checkout {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
}

interface CloseThreadDialogProps {
  /** A run is active, so nothing can be sent yet. */
  readonly running: boolean;
  /** The title carries `(PR n)`: the thread is waiting on a pull request. */
  readonly hasPullRequest: boolean;
  /** The thread's own folder; null when there is none to check. */
  readonly checkout: Checkout | null;
  /** Cleans up after an integrated pull request; resolves to what went wrong, if anything. */
  readonly onClose: (repository: RepositoryState) => Promise<string | null>;
  readonly onAskToVerify: (usesTfs: boolean) => void;
  readonly onCreatePullRequest: (usesTfs: boolean) => void;
  /** Marks the thread Done and keeps its branch and worktree. */
  readonly onCloseWithoutPullRequest: () => void;
  /** Asks the agent to commit and push everything, then close. */
  readonly onSaveAndClose: (deleteBranch: boolean) => void;
}

export function CloseThreadDialog(props: CloseThreadDialogProps) {
  const open = useCloseThreadStore((state) => state.open);
  const setOpen = useCloseThreadStore((state) => state.setOpen);
  // Checking again is a fresh mount of the content, which asks git anew.
  const [attempt, setAttempt] = useState(0);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogPopup>
        {open ? (
          <CloseThreadContent
            {...props}
            key={attempt}
            close={() => setOpen(false)}
            checkAgain={() => setAttempt((current) => current + 1)}
          />
        ) : null}
      </AlertDialogPopup>
    </AlertDialog>
  );
}

type Check =
  | { readonly status: "checking" }
  | { readonly status: "failed"; readonly message: string }
  | { readonly status: "done"; readonly repository: RepositoryState | null };

function CloseThreadContent(
  props: CloseThreadDialogProps & {
    readonly close: () => void;
    readonly checkAgain: () => void;
  },
) {
  const gt = useGT();
  const readCheckout = useAtomCommand(projectEnvironment.checkoutState, { reportFailure: false });
  const environmentId = props.checkout?.environmentId ?? null;
  const cwd = props.checkout?.cwd ?? null;
  const [check, setCheck] = useState<Check>(
    cwd === null ? { status: "done", repository: null } : { status: "checking" },
  );
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks git about the folder when the dialog opens
  useEffect(() => {
    if (environmentId === null || cwd === null) return;
    void readCheckout({ environmentId, input: { cwd } }).then((result) => {
      if (result._tag === "Success") {
        setCheck({ status: "done", repository: result.value.repository });
        return;
      }
      const failure = squashAtomCommandFailure(result);
      setCheck({
        status: "failed",
        message: failure instanceof Error ? failure.message : gt`Could not check the folder.`,
      });
    });
  }, [environmentId, cwd, readCheckout, gt]);

  const repository = check.status === "done" ? check.repository : null;
  const unsaved = repository !== null && (repository.uncommitted > 0 || repository.unpushed > 0);
  const integrated = repository !== null && repository.integrated && !unsaved;
  // Without a repository there is nothing that closing could lose.
  const nothingToLose = check.status === "done" && !unsaved;

  const saveAndClose = (deleteBranch: boolean) => {
    props.close();
    props.onSaveAndClose(deleteBranch);
  };

  const closeIntegrated = async (target: RepositoryState) => {
    setClosing(true);
    setCloseError(null);
    const error = await props.onClose(target);
    setClosing(false);
    if (error === null) props.close();
    else setCloseError(error);
  };

  const base = repository?.base ?? "development";
  const usesTfs = repository?.usesTfs ?? true;

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {props.hasPullRequest || integrated ? gt`Close this thread?` : gt`No pull request yet`}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {props.hasPullRequest || integrated
            ? gt`The thread closes once its branch is part of ${{ base }}.`
            : gt`This thread has no pull request in its title. Create one now, or close without it: the thread is marked Done and its branch is kept.`}
        </AlertDialogDescription>
      </AlertDialogHeader>

      <div className="mx-6 mb-3 flex flex-col gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
        {check.status === "checking" ? (
          <span className="flex items-center gap-2 text-muted-foreground">
            <CircleDashedIcon className="size-4 shrink-0" />
            {gt`Checking the thread's branch…`}
          </span>
        ) : null}
        {check.status === "failed" ? (
          <span className="text-destructive-foreground">{check.message}</span>
        ) : null}
        {check.status === "done" && repository === null ? (
          <span className="text-muted-foreground">{gt`This folder is not a repository.`}</span>
        ) : null}
        {repository !== null ? (
          <>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{repository.branch ?? gt`Detached`}</span>
              <span className="truncate text-xs text-muted-foreground">{repository.name}</span>
            </div>
            {unsaved ? (
              <span className="flex items-center gap-2 text-warning-foreground tabular-nums">
                <TriangleAlertIcon className="size-4 shrink-0" />
                <span className="flex flex-wrap gap-x-3">
                  {repository.uncommitted > 0 ? (
                    <span>{gt`${{ count: String(repository.uncommitted) }} files not committed`}</span>
                  ) : null}
                  {repository.unpushed > 0 ? (
                    <span>{gt`${{ count: String(repository.unpushed) }} commits not pushed`}</span>
                  ) : null}
                </span>
              </span>
            ) : integrated ? (
              <span className="flex items-center gap-2 text-success-foreground">
                <CircleCheckIcon className="size-4 shrink-0" />
                {gt`Integrated into ${{ base }}`}
              </span>
            ) : props.hasPullRequest ? (
              <span className="flex items-center gap-2 text-warning-foreground">
                <TriangleAlertIcon className="size-4 shrink-0" />
                {gt`Not in ${{ base }} yet. The thread stays open.`}
              </span>
            ) : (
              <span className="flex items-center gap-2 text-success-foreground">
                <CircleCheckIcon className="size-4 shrink-0" />
                {gt`Everything is committed and pushed`}
              </span>
            )}
            {integrated ? (
              <span className="text-xs text-muted-foreground">
                {!repository.isSeparateBranch
                  ? gt`The thread is marked Done.`
                  : repository.isWorktree
                    ? gt`Its worktree and local branch are deleted and the thread is marked Done.`
                    : gt`The folder switches to ${{ base }}, the local branch is deleted and the thread is marked Done.`}
              </span>
            ) : null}
          </>
        ) : null}
        {closeError ? <span className="text-destructive-foreground">{closeError}</span> : null}
        {props.running ? (
          <span className="text-warning-foreground">
            {gt`A run is still active. Wait for it to finish first.`}
          </span>
        ) : null}
      </div>

      <AlertDialogFooter>
        <AlertDialogClose render={<Button variant="outline" />}>{gt`Cancel`}</AlertDialogClose>
        {unsaved ? (
          <>
            {repository.isSeparateBranch && !props.hasPullRequest ? (
              <Button
                variant="destructive"
                disabled={props.running}
                onClick={() => saveAndClose(true)}
              >
                {gt`Commit, push and delete branch`}
              </Button>
            ) : null}
            <Button disabled={props.running} onClick={() => saveAndClose(false)}>
              {gt`Commit and push`}
            </Button>
          </>
        ) : integrated ? (
          <Button
            variant="destructive"
            disabled={props.running || closing}
            onClick={() => void closeIntegrated(repository)}
          >
            {closing ? gt`Closing…` : gt`Close thread`}
          </Button>
        ) : props.hasPullRequest ? (
          <>
            <Button
              variant="outline"
              disabled={props.running}
              onClick={() => {
                props.close();
                props.onAskToVerify(usesTfs);
              }}
            >
              {gt`Ask Claude to verify`}
            </Button>
            <Button disabled={check.status === "checking"} onClick={props.checkAgain}>
              {gt`Check again`}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              disabled={props.running || !nothingToLose}
              onClick={() => {
                props.close();
                props.onCloseWithoutPullRequest();
              }}
            >
              {gt`Close without pull request`}
            </Button>
            <Button
              disabled={props.running || check.status === "checking"}
              onClick={() => {
                props.close();
                props.onCreatePullRequest(usesTfs);
              }}
            >
              {gt`Create pull request`}
            </Button>
          </>
        )}
      </AlertDialogFooter>
    </>
  );
}
