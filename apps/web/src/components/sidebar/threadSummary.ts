import type { EnvironmentThread } from "@t3tools/client-runtime/state/models";

type TurnItem = EnvironmentThread["projection"]["visibleTurnItems"][number]["item"];

export interface ThreadSummaryFacts {
  /** What the agent is doing right now, from its latest item; null when nothing was seen yet. */
  readonly now: {
    readonly kind: "editing" | "running" | "searching" | "thinking";
    readonly detail: string;
  } | null;
  /** The opening of the agent's latest reply. */
  readonly lastReply: string | null;
  /** The user's latest request. */
  readonly lastRequest: string | null;
  readonly filesChanged: number;
  readonly additions: number;
  readonly deletions: number;
}

const REPLY_LIMIT = 260;
const REQUEST_LIMIT = 140;

function firstLine(text: string): string {
  return text.trim().split(/\r?\n/, 1)[0] ?? "";
}

function plainExcerpt(markdown: string, limit: number): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[`*_>#]+/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return text.length <= limit ? text : `${text.slice(0, limit - 1).trimEnd()}…`;
}

function nowFromItem(item: TurnItem): ThreadSummaryFacts["now"] {
  switch (item.type) {
    case "file_change":
      return { kind: "editing", detail: item.fileName };
    case "command_execution":
      return {
        kind: "running",
        detail: plainExcerpt(item.description ?? firstLine(item.input), 80),
      };
    case "file_search":
    case "web_search":
      return { kind: "searching", detail: "" };
    case "reasoning":
      return { kind: "thinking", detail: "" };
    default:
      return null;
  }
}

/** The short account of a thread the sidebar card gives: now, what it answered, what it changed. */
export function summarizeThread(
  visibleTurnItems: ReadonlyArray<{ readonly item: TurnItem }>,
  messages: ReadonlyArray<{ readonly id: string; readonly text: string }>,
): ThreadSummaryFacts {
  // A settled message can arrive without its text; the conversation holds it under the same id.
  const textOf = (item: { readonly messageId: string; readonly text: string }) =>
    item.text !== ""
      ? item.text
      : (messages.find((message) => message.id === item.messageId)?.text ?? "");
  let lastReply: string | null = null;
  let lastRequest: string | null = null;
  let now: ThreadSummaryFacts["now"] = null;
  let additions = 0;
  let deletions = 0;
  const files = new Set<string>();
  for (const { item } of visibleTurnItems) {
    if (item.type === "assistant_message") {
      const text = textOf(item);
      if (text.trim() !== "") lastReply = plainExcerpt(text, REPLY_LIMIT);
    } else if (item.type === "user_message") {
      const text = textOf(item);
      if (text.trim() !== "") lastRequest = plainExcerpt(text, REQUEST_LIMIT);
    } else if (item.type === "file_change") {
      files.add(item.fileName);
      additions += item.additions ?? 0;
      deletions += item.deletions ?? 0;
    }
    now = nowFromItem(item) ?? now;
  }
  return { now, lastReply, lastRequest, filesChanged: files.size, additions, deletions };
}
