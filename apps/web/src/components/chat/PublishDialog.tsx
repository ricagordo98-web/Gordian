import { useGT } from "gt-react";
import { useEffect } from "react";

import { usePublishStore } from "../../publishStore";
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

interface PublishDialogProps {
  readonly projectName: string;
  /** A run is active, so nothing can be sent yet. */
  readonly running: boolean;
  readonly hasUncommittedChanges: boolean;
  readonly onPublish: () => void;
}

export function PublishDialog(props: PublishDialogProps) {
  const gt = useGT();
  const open = usePublishStore((state) => state.open);
  const setOpen = usePublishStore((state) => state.setOpen);
  const registerHost = usePublishStore((state) => state.registerHost);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- offers the sidebar button while this view is mounted
  useEffect(() => registerHost(), [registerHost]);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>{gt`Publish ${{ project: props.projectName }}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {gt`Claude publishes this project from this thread, using the project's own publish process (which can mean installing the new version), and reports what went out. No pull request is opened.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {props.running ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`A run is still active. Wait for it to finish first.`}
          </p>
        ) : null}
        {props.hasUncommittedChanges ? (
          <p className="px-6 text-sm text-warning-foreground">
            {gt`There are changes that are not committed. Claude may publish them too.`}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>{gt`Cancel`}</AlertDialogClose>
          <Button
            disabled={props.running}
            onClick={() => {
              setOpen(false);
              props.onPublish();
            }}
          >
            {gt`Publish`}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
