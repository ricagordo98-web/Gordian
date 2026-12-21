import { useGT } from "gt-react";
import { CheckIcon, CopyIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";

import { updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";
import { useDailyReportStore } from "../../dailyReportStore";
import { Button } from "../ui/button";
import { Dialog, DialogPopup, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";
import { buildDailyReport, todayKey } from "./dailyReport";

interface DailyReportDialogProps {
  /** Read when the report is built, so the list is not rebuilt on every sidebar render. */
  readonly getThreads: () => Parameters<typeof buildDailyReport>[0];
}

function DailyReportBody({ getThreads }: DailyReportDialogProps) {
  const gt = useGT();
  const saved = useClientSettings((settings) => settings.sidebarDailyReport);
  const [opened] = useState(() => {
    const now = new Date();
    const key = todayKey(now);
    const edited = saved.date === key;
    const generated = buildDailyReport(getThreads(), now);
    return { key, generated, edited, text: edited ? saved.text : generated };
  });
  const key = opened.key;
  const [text, setText] = useState(opened.text);
  const [generated, setGenerated] = useState(opened.generated);
  // Only what the user changed is kept; an untouched report is rebuilt the next time it opens.
  const save = (value: string) =>
    void updateClientSettings({
      sidebarDailyReport: value === generated ? { date: "", text: "" } : { date: key, text: value },
    });
  const { copyToClipboard, isCopied } = useCopyToClipboard();

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-medium">{gt`Daily report`}</h3>
        <p className="text-xs text-muted-foreground">
          {gt`What moved today, ready to edit and send.`}
        </p>
      </div>
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => save(text)}
        className="min-h-72"
        spellCheck={false}
        aria-label={gt`Daily report`}
      />
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            const fresh = buildDailyReport(getThreads(), new Date());
            setText(fresh);
            setGenerated(fresh);
            void updateClientSettings({ sidebarDailyReport: { date: "", text: "" } });
          }}
        >
          <RotateCcwIcon aria-hidden className="size-3.5" />
          {gt`Start over`}
        </Button>
        {opened.edited ? (
          <span className="text-xs text-muted-foreground">{gt`Edited earlier today`}</span>
        ) : null}
        <Button
          size="sm"
          onClick={() => {
            save(text);
            copyToClipboard(text);
          }}
        >
          {isCopied ? (
            <CheckIcon aria-hidden className="size-3.5" />
          ) : (
            <CopyIcon aria-hidden className="size-3.5" />
          )}
          {isCopied ? gt`Copied` : gt`Copy`}
        </Button>
      </div>
    </div>
  );
}

export function DailyReportDialog(props: DailyReportDialogProps) {
  const gt = useGT();
  const open = useDailyReportStore((state) => state.open);
  const setOpen = useDailyReportStore((state) => state.setOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPopup className="max-w-xl">
        <DialogTitle className="sr-only">{gt`Daily report`}</DialogTitle>
        {open ? <DailyReportBody {...props} /> : null}
      </DialogPopup>
    </Dialog>
  );
}
