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
  /** A run is active, so the thread cannot be closed yet. */
  readonly running: boolean;
  readonly hasUncommittedChanges: boolean;
  readonly unpushedCommits: number;
  /** The branch has no upstream, so nothing it holds has been pushed. */
  readonly neverPushed: boolean;
  readonly onConfirm: () => void;
}

export function CloseThreadDialog(props: CloseThreadDialogProps) {
  const gt = useGT();
  const open = useCloseThreadStore((state) => state.open);
  const setOpen = useCloseThreadStore((state) => state.setOpen);
  const blocked =
    props.running || props.hasUncommittedChanges || props.unpushedCommits > 0 || props.neverPushed;
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>{gt`Close this thread?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {gt`Your pull request skill confirms that the pull request to development was approved and completed, then deletes this thread's branch and worktree and marks the thread Done.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {props.running ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`A run is still active. Wait for it to finish before closing.`}
          </p>
        ) : null}
        {props.hasUncommittedChanges ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`There are changes that are not committed. Commit them before closing.`}
          </p>
        ) : null}
        {props.unpushedCommits > 0 || props.neverPushed ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`There are commits that were not pushed yet. Push them before closing.`}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>{gt`Cancel`}</AlertDialogClose>
          <Button
            variant="destructive"
            disabled={blocked}
            onClick={() => {
              setOpen(false);
              props.onConfirm();
            }}
          >
            {gt`Close thread`}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
