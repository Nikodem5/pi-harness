/** Usage report over recorded Pi sessions. Run: npm run report -- [--days N] [--dir PATH] [--json] */
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { readSessions, type Session } from "./sessions.ts";

const { values } = parseArgs({
  options: {
    days: { type: "string" },
    dir: { type: "string", default: join(process.env.PI_CODING_AGENT_DIR ?? join(homedir(), ".pi", "agent"), "sessions") },
    json: { type: "boolean", default: false },
  },
});
const days = values.days === undefined ? undefined : Number(values.days);
if (days !== undefined && !(days > 0)) {
  console.error("--days must be a positive number");
  process.exit(1);
}
const since = days === undefined ? "" : new Date(Date.now() - days * 86_400_000).toISOString();
const sessions = readSessions(values.dir).filter((session) => session.startedAt >= since);

const sum = (list: Session[], pick: (session: Session) => number) => list.reduce((total, item) => total + pick(item), 0);
const usd = (value: number) => `$${value.toFixed(4)}`;
const compactionUsd = (list: Session[]) => (sum(list, (s) => s.compactions) === 0 ? "-" : usd(sum(list, (s) => s.compactionCost)));
const percent = (part: number, whole: number) => (whole === 0 ? "-" : `${((100 * part) / whole).toFixed(0)}%`);

if (values.json) {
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
  const unpriced = sum(sessions, (s) => s.unpricedCalls);
  if (unpriced > 0) console.log(`${unpriced} calls used models without a known price and are not in the cost.`);
}
