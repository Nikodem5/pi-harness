/** Usage report over recorded Pi sessions. Run: npm run report -- [--days N] [--dir PATH] [--json] */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { readSessions, type Session } from "./sessions.ts";

export type ReportOptions = {
  readonly days?: number;
  readonly dir: string;
  readonly explicitDir: boolean;
  readonly json: boolean;
  readonly help: boolean;
};

const USAGE = "Usage: npm run report -- [--days N] [--dir PATH] [--json]";

export function defaultSessionsDir(env: NodeJS.ProcessEnv = process.env): string {
  return join(env.PI_CODING_AGENT_DIR ?? join(homedir(), ".pi", "agent"), "sessions");
}

export function parseReportArgs(args: string[], env: NodeJS.ProcessEnv = process.env): ReportOptions {
  const { values } = parseArgs({
    args,
    options: {
      days: { type: "string" },
      dir: { type: "string" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  const days = values.days === undefined ? undefined : Number(values.days);
  if (days !== undefined && (!Number.isFinite(days) || days <= 0)) {
    throw new Error("--days must be a finite positive number");
  }
  return {
    days,
    dir: values.dir ?? defaultSessionsDir(env),
    explicitDir: values.dir !== undefined,
    json: values.json,
    help: values.help,
  };
}

export function filterByDays(sessions: readonly Session[], days: number | undefined, now = Date.now()): Session[] {
  if (days === undefined) return [...sessions];
  const sinceMs = now - days * 86_400_000;
  return sessions.filter((session) => Date.parse(session.startedAt) >= sinceMs);
}

const sum = (list: readonly Session[], pick: (session: Session) => number) => list.reduce((total, item) => total + pick(item), 0);
const usd = (value: number) => `$${value.toFixed(4)}`;
const compactionUsd = (list: readonly Session[]) => (sum(list, (s) => s.compactions) === 0 ? "-" : usd(sum(list, (s) => s.compactionCost)));
const percent = (part: number, whole: number) => (whole === 0 ? "-" : `${((100 * part) / whole).toFixed(0)}%`);

function main(argv: string[]) {
  let options: ReportOptions;
  try {
    options = parseReportArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(USAGE);
    process.exit(1);
  }
  if (options.help) {
    console.log(USAGE);
    return;
  }
  if (!existsSync(options.dir)) {
    if (options.explicitDir) {
      console.error(`Session directory not found: ${options.dir}`);
      process.exit(1);
    }
    console.log(options.json ? "[]" : "No sessions found.");
    return;
  }

  const sessions = filterByDays(readSessions(options.dir), options.days);
  if (options.json) {
    console.log(JSON.stringify(sessions, null, 2));
  } else if (sessions.length === 0) {
    console.log("No sessions found.");
  } else {
    console.table(
      sessions.map((s) => ({
        started: s.startedAt.slice(0, 16).replace("T", " "),
        model: s.selected,
        calls: s.calls,
        tools: s.declaredTools,
        "start tok": s.startTokens,
        "max ctx": s.maxContext,
        "cache hit": percent(s.hit, s.hit + s.miss),
        cost: usd(s.cost.total),
        compaction: compactionUsd([s]),
      })),
    );
    const groups = Map.groupBy(sessions, (session) => session.selected);
    console.table(
      [...groups, ["TOTAL", sessions] as const].map(([model, list]) => {
        const total = sum(list, (s) => s.cost.total);
        return {
          model,
          sessions: list.length,
          calls: sum(list, (s) => s.calls),
          "avg start tok": Math.round(sum(list, (s) => s.startTokens) / list.length),
          cost: usd(total),
          compaction: compactionUsd(list),
          "uncached in": percent(sum(list, (s) => s.cost.miss), total),
          "cached in": percent(sum(list, (s) => s.cost.hit), total),
          output: percent(sum(list, (s) => s.cost.output), total),
        };
      }),
    );
    const branchSummaries = sum(sessions, (s) => s.branchSummaries);
    if (branchSummaries > 0) {
      console.log(`Includes ${usd(sum(sessions, (s) => s.branchSummaryCost))} across ${branchSummaries} branch summaries.`);
    }
    const unpriced = sum(sessions, (s) => s.unpricedCalls);
    if (unpriced > 0) console.log(`${unpriced} calls used models without a known price and are not in the cost.`);
  }
}

if (process.argv[1] !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  main(process.argv.slice(2));
}
