import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts";
import { resolveProvidersForCwd } from "@t3tools/client-runtime/providerSkills";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";
import { useGT, useMessages } from "gt-react";

import { useClientSettings } from "../../hooks/useSettings";
import { useNowMinute } from "../../hooks/useNowMinute";
import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { cn } from "../../lib/utils";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../../state/server";
import {
  limitReading,
  limitValueColor,
  type ThreadDetailsUsageInput,
  type UsageTone,
} from "./ThreadDetailsUsage";
import { resolveThreadDetailsLimits } from "./ThreadDetailsUsage.logic";

const MAX_CHIPS = 3;

function Chip(props: { readonly label: string; readonly value: string; readonly tone: UsageTone }) {
  return (
    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
      <span className="text-muted-foreground">{props.label}</span>
      <span className={cn("font-medium", limitValueColor(props.tone))}>{props.value}</span>
    </span>
  );
}

/** Usage limits and context window in the top bar, so the details panel needs no room for them. */
export function ChatHeaderUsage(props: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string | null;
  readonly providerInstanceId: ThreadDetailsUsageInput["providerInstanceId"];
  readonly model: ThreadDetailsUsageInput["model"];
  readonly sources: ThreadDetailsUsageInput["sources"];
  readonly contextWindow: ThreadDetailsUsageInput["contextWindow"];
}) {
  const gt = useGT();
  const m = useMessages();
  const locale = useFormattingLocale();
  const providers = resolveProvidersForCwd(
    useAtomValue(serverEnvironment.providersValueAtom(props.environmentId)) ??
      EMPTY_SERVER_PROVIDERS,
    props.cwd,
  );
  const showUsed = useClientSettings((settings) => settings.usageLimitsShowUsed);
  const nowMinute = useNowMinute();
  const now = Date.parse(`${nowMinute}:00Z`);
  const resolved = resolveThreadDetailsLimits(
    props.providerInstanceId,
    props.model,
    providers,
    props.sources,
    now,
  );
  const limits = resolved?.kind === "instance" ? resolved.limits : undefined;
  const windows =
    resolved?.kind === "pool"
      ? resolved.windows
      : limits && limitsNotice(limits, m) === null
        ? limits.windows
        : [];
  const context = props.contextWindow;
  const contextPercent =
    context?.maxTokens != null && context.maxTokens > 0 && context.usedPercentage !== null
      ? Math.round(Math.max(0, Math.min(100, context.usedPercentage)))
      : null;
  if (windows.length === 0 && !context) return null;
  return (
    <div
      data-testid="chat-header-usage"
      role="group"
      aria-label={gt`Usage`}
      className="hidden shrink-0 items-center gap-3 text-xs tabular-nums md:flex"
    >
      {windows.slice(0, MAX_CHIPS).map((window) => {
        const reading = limitReading(window, now, showUsed);
        return (
          <Chip
            key={`${window.kind}:${window.id}`}
            label={window.label}
            value={`${reading.displayed}%`}
            tone={reading.tone}
          />
        );
      })}
      {context ? (
        <Chip
          label={gt({ context: "context window row label" })`Context`}
          value={
            contextPercent === null
              ? formatContextWindowTokens(context.usedTokens, locale)
              : `${contextPercent}%`
          }
          tone={
            contextPercent === null
              ? null
              : contextPercent >= 90
                ? "error"
                : contextPercent >= 80
                  ? "warning"
                  : null
          }
        />
      ) : null}
    </div>
  );
}
