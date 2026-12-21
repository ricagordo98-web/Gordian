import { useGT } from "gt-react";

import { useCloseThreadStore } from "../../closeThreadStore";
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
  /** Marks the thread Done and keeps its branch and worktree. */
  readonly onCloseWithoutPullRequest: () => void;
}

export function CloseThreadDialog(props: CloseThreadDialogProps) {
  const gt = useGT();
  const open = useCloseThreadStore((state) => state.open);
  const setOpen = useCloseThreadStore((state) => state.setOpen);
  const unsavedWork = props.hasUncommittedChanges || props.unpushedCommits > 0 || props.neverPushed;
  // Closing deletes the branch and worktree, so only what is saved and pushed may go.
  const closeBlocked = props.running || unsavedWork;
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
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
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>{gt`Cancel`}</AlertDialogClose>
          {props.hasPullRequest ? (
            <Button
              variant="destructive"
              disabled={closeBlocked}
              onClick={() => {
                setOpen(false);
                props.onClose();
              }}
            >
              {gt`Close thread`}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                disabled={props.running}
                onClick={() => {
                  setOpen(false);
                  props.onCloseWithoutPullRequest();
                }}
              >
                {gt`Close without pull request`}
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
