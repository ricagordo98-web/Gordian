import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { ChartNoAxesColumnIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useHiddenNavigationEntries } from "../../hooks/useHiddenNavigationEntries";
import { useIssuesSupported } from "../../state/environments";
import { readIssueListPreferences } from "../issue/issueListPreferences";
import { IssueGlyph } from "../issue/issuePresentation";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

function Divider() {
  return <span aria-hidden className="h-4 w-px shrink-0 bg-border" />;
}

function NavButton(props: {
  readonly label: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <SharedTooltipTrigger
      render={
        <button
          type="button"
          aria-label={props.label}
          onClick={props.onClick}
          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [-webkit-app-region:no-drag]"
        />
      }
      label={props.label}
    >
      {props.children}
    </SharedTooltipTrigger>
  );
}

/** Usage and issues in the top bar, set apart from their neighbors by thin dividers. */
export function ChatHeaderNav() {
  const gt = useGT();
  const navigate = useNavigate();
  const issuesSupported = useIssuesSupported();
  const [hiddenEntries] = useHiddenNavigationEntries();
  const showUsage = !hiddenEntries.includes("usage");
  const showIssues = issuesSupported && !hiddenEntries.includes("issues");
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {showUsage ? (
        <>
          <Divider />
          <NavButton label={gt`Usage`} onClick={() => void navigate({ to: "/usage" })}>
            <ChartNoAxesColumnIcon aria-hidden className="size-4" />
          </NavButton>
        </>
      ) : null}
      {showIssues ? (
        <>
          <Divider />
          <NavButton
            label={gt({ context: "sidebar link to the list of issues" })`Issues`}
            onClick={() => void navigate({ to: "/issues", search: readIssueListPreferences() })}
          >
            <IssueGlyph.issue aria-hidden className="size-4" />
          </NavButton>
        </>
      ) : null}
      <Divider />
    </div>
  );
}
