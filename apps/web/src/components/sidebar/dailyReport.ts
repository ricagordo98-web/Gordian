import { hasPrTitleSuffix, resolveThreadWorkState, type ThreadWorkState } from "./threadWorkState";

type ReportThread = Parameters<typeof resolveThreadWorkState>[0] & {
  readonly title: string;
  readonly projectName: string;
};

const PR_NUMBER = /\(PR\s*#?(\d+)\)\s*$/i;

// The report is written for the user's colleagues, in Portuguese, whatever language the app shows.
const STATUS_TEXT: Record<Exclude<ThreadWorkState, "waitingPr">, string> = {
  done: "concluído",
  working: "em curso",
  needsYou: "a aguardar validação",
  stopped: "interrompido",
  standby: "em pausa",
};

function startOfDayMs(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function lastActivityMs(thread: ReportThread): number | null {
  const times = [
    thread.latestRun?.completedAt,
    thread.latestRun?.startedAt,
    thread.latestUserMessageAt,
    thread.settledAt,
  ]
    .map((iso) => Date.parse(iso ?? ""))
    .filter((ms) => !Number.isNaN(ms));
  return times.length === 0 ? null : Math.max(...times);
}

/** Titles read "<Project> - <topic>", and the report already groups by project. */
function withoutProjectPrefix(title: string, projectName: string): string {
  const prefix = `${projectName} - `;
  return projectName !== "" && title.toLowerCase().startsWith(prefix.toLowerCase())
    ? title.slice(prefix.length)
    : title;
}

function describe(thread: ReportThread): string {
  const state = resolveThreadWorkState(thread);
  const title = withoutProjectPrefix(
    thread.title.replace(PR_NUMBER, "").trim(),
    thread.projectName,
  );
  if (state !== "waitingPr") return `${title} (${STATUS_TEXT[state]})`;
  const number = hasPrTitleSuffix(thread.title) ? PR_NUMBER.exec(thread.title)?.[1] : undefined;
  return `${title} (${number ? `PR ${number} em revisão` : "PR em revisão"})`;
}

/** A plain-text summary of what moved today, grouped by project, ready to edit and send. */
export function buildDailyReport(threads: readonly ReportThread[], now: Date): string {
  const since = startOfDayMs(now);
  const byProject = new Map<string, string[]>();
  for (const thread of threads) {
    const activity = lastActivityMs(thread);
    if (activity === null || activity < since) continue;
    const project = thread.projectName === "" ? "Sem projeto" : thread.projectName;
    const lines = byProject.get(project) ?? [];
    lines.push(`- ${describe(thread)}`);
    byProject.set(project, lines);
  }
  const date = now.toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const heading = `Relatório do dia (${date})`;
  // oxlint-disable-next-line t3code/no-untranslated-copy -- the report is written in Portuguese for the user's colleagues
  if (byProject.size === 0) return `${heading}\n\nSem atividade registada hoje.`;
  const sections = [...byProject]
    .toSorted((a, b) => b[1].length - a[1].length)
    .map(([project, lines]) => `${project}\n${lines.join("\n")}`);
  return `${heading}\n\n${sections.join("\n\n")}`;
}

export function todayKey(now: Date): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}
