import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { CheckoutState, EnvironmentId, ProjectId } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { useState } from "react";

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

interface CloseThreadDialogProps {
  /** A run is active, so nothing can be sent yet. */
  readonly running: boolean;
  readonly hasUncommittedChanges: boolean;
  readonly unpushedCommits: number;
  /** The title carries `(PR n)`: the thread is waiting on a pull request the skill can validate. */
  readonly hasPullRequest: boolean;
  /** The branch has no upstream, so nothing it holds has been pushed. */
  readonly neverPushed: boolean;
  readonly onClose: () => void;
  readonly onCreatePullRequest: () => void;
  /** Where the thread works; null when there is no folder to check. */
  readonly checkout: {
    readonly environmentId: EnvironmentId;
    readonly cwd: string;
    readonly projectId: ProjectId | null;
    readonly worktreePath: string | null;
  } | null;
  /** Marks the thread Done and keeps its branch and worktree. */
  readonly onCloseWithoutPullRequest: () => void;
  /** Asks the agent to commit and push everything, then close. */
  readonly onSaveAndClose: (deleteBranch: boolean) => void;
}

export function CloseThreadDialog(props: CloseThreadDialogProps) {
  const gt = useGT();
  const open = useCloseThreadStore((state) => state.open);
  const setOpen = useCloseThreadStore((state) => state.setOpen);
  const unsavedWork = props.hasUncommittedChanges || props.unpushedCommits > 0 || props.neverPushed;
  // Closing deletes the branch and worktree, so only what is saved and pushed may go.
  const closeBlocked = props.running || unsavedWork;
  const readCheckout = useAtomCommand(projectEnvironment.checkoutState, { reportFailure: false });
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<CheckoutState | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setPending(null);
      setCheckError(null);
    }
  };

  // A thread never closes without proof that its work is committed and pushed.
  const closeAfterCheck = async (close: () => void) => {
    const checkout = props.checkout;
    if (checkout === null) {
      changeOpen(false);
      close();
      return;
    }
    setChecking(true);
    setCheckError(null);
    const { environmentId, ...input } = checkout;
    const result = await readCheckout({ environmentId, input });
    setChecking(false);
    if (result._tag === "Failure") {
      const failure = squashAtomCommandFailure(result);
      setCheckError(failure instanceof Error ? failure.message : gt`Could not check the folder.`);
      return;
    }
    if (result.value.pending.length > 0) {
      setPending(result.value);
      return;
    }
    changeOpen(false);
    close();
  };

  if (pending) {
    const separate = pending.pending.every((repository) => repository.isSeparateBranch);
    const saveAndClose = (deleteBranch: boolean) => {
      changeOpen(false);
      props.onSaveAndClose(deleteBranch);
    };
    return (
      <AlertDialog open={open} onOpenChange={changeOpen}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>{gt`This work is not saved yet`}</AlertDialogTitle>
            <AlertDialogDescription>
              {gt`The thread stays open until everything is committed and pushed. Claude can do it now and then close the thread.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="mx-6 mb-2 flex max-h-60 flex-col gap-2 overflow-y-auto">
            {pending.pending.map((repository) => (
              <li
                key={repository.name}
                className="flex list-none flex-col gap-1 rounded-lg border bg-muted/40 p-3 text-sm"
              >
                <span className="truncate font-medium">{repository.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {repository.branch ?? gt`Detached`}
                </span>
                <span className="flex flex-wrap gap-x-3 text-xs text-warning-foreground tabular-nums">
                  {repository.uncommitted > 0 ? (
                    <span>{gt`${{ count: String(repository.uncommitted) }} files not committed`}</span>
                  ) : null}
                  {repository.unpushed > 0 ? (
                    <span>{gt`${{ count: String(repository.unpushed) }} commits not pushed`}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" />}>{gt`Cancel`}</AlertDialogClose>
            {separate ? (
              <Button
                variant="destructive"
                disabled={props.running}
                onClick={() => saveAndClose(true)}
              >
                {gt`Commit, push and delete branch`}
              </Button>
            ) : null}
            <Button disabled={props.running} onClick={() => saveAndClose(false)}>
              {separate ? gt`Commit, push and keep branch` : gt`Commit and push`}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {props.hasPullRequest ? gt`Close this thread?` : gt`No pull request yet`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {props.hasPullRequest
              ? gt`Your pull request skill confirms that the pull request to development was approved and completed, then deletes this thread's branch and worktree and marks the thread Done.`
              : gt`This thread has no pull request in its title. Create one now? The thread then waits on the pull request, and you can close it once it is approved. Or close it without a pull request: it is marked Done and its branch and worktree are kept.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {props.running ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`A run is still active. Wait for it to finish first.`}
          </p>
        ) : null}
        {props.hasPullRequest && props.hasUncommittedChanges ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`There are changes that are not committed. Commit them before closing.`}
          </p>
        ) : null}
        {props.hasPullRequest && (props.unpushedCommits > 0 || props.neverPushed) ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`There are commits that were not pushed yet. Push them before closing.`}
          </p>
        ) : null}
        {checkError ? (
          <p className="px-6 text-sm text-destructive-foreground">{checkError}</p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>{gt`Cancel`}</AlertDialogClose>
          {props.hasPullRequest ? (
            <Button
              variant="destructive"
              disabled={closeBlocked || checking}
              onClick={() => void closeAfterCheck(props.onClose)}
            >
              {checking ? gt`Checking…` : gt`Close thread`}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                disabled={props.running || checking}
                onClick={() => void closeAfterCheck(props.onCloseWithoutPullRequest)}
              >
                {checking ? gt`Checking…` : gt`Close without pull request`}
              </Button>
              <Button
                disabled={props.running}
                onClick={() => {
                  setOpen(false);
                  props.onCreatePullRequest();
                }}
              >
                {gt`Create pull request`}
              </Button>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
