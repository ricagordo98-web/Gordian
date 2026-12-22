import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";

import { useHiddenNavigationEntries } from "../../hooks/useHiddenNavigationEntries";
import { usePullRequestsSupported } from "../../state/environments";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { readPullRequestListPreferences } from "../pullRequest/pullRequestListPreferences";
import { ThreadDetailsControl } from "./ThreadDetailsControl";
import { THREAD_DETAILS_PANEL_LABEL_CLASS } from "./threadDetailsPanelStyles";

/** Opens the pull request list from the Workspace section. */
export function ThreadDetailsPullRequestsRow() {
  const gt = useGT();
  const navigate = useNavigate();
  const supported = usePullRequestsSupported();
  const [hiddenEntries] = useHiddenNavigationEntries();
  if (!supported || hiddenEntries.includes("pullRequests")) return null;
  return (
    <ThreadDetailsControl
      size="xs"
      variant="ghost"
      part="row"
      panel
      onClick={() =>
        void navigate({ to: "/pull-requests", search: readPullRequestListPreferences() })
      }
    >
      <PullRequestGlyph.pullRequest className="size-3.5" />
      <span className={THREAD_DETAILS_PANEL_LABEL_CLASS}>{gt`Pull requests`}</span>
    </ThreadDetailsControl>
  );
}
