import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { costOf, isPeak } from "../src/pricing.ts";
import { filterByDays, parseReportArgs } from "../src/report.ts";
import { parseSession } from "../src/sessions.ts";

const PEAK = "2026-12-17T02:00:00Z";
const OFF_PEAK = "2026-12-17T14:00:00Z";
const near = (actual: number | undefined, expected: number) => assert.ok(Math.abs((actual ?? NaN) - expected) < 1e-9, `${actual} != ${expected}`);

test("peak windows include their start, exclude their end, and skip weekends", () => {
  const cases: [string, boolean][] = [
    ["2026-12-17T00:59:59Z", false], ["2026-12-17T01:00:00Z", true], ["2026-12-17T03:59:59Z", true],
    ["2026-12-17T04:00:00Z", false], ["2026-12-17T06:00:00Z", true], ["2026-12-17T10:00:00Z", false],
    ["2026-12-19T02:00:00Z", false], ["2026-12-20T07:00:00Z", false],
  ];
  for (const [at, expected] of cases) assert.equal(isPeak(new Date(at)), expected, at);
});

test("prices each token type and halves them off-peak", () => {
  const tokens = { miss: 1e6, hit: 1e6, output: 1e6 };
  near(costOf("deepseek-flash", tokens, new Date(PEAK))?.total, 1.506);
  near(costOf("deepseek-flash", tokens, new Date(OFF_PEAK))?.total, 0.753);
  assert.equal(costOf("other", tokens, new Date(PEAK)), undefined);
});

const assistant = (model: string, input: number, cacheRead: number, output: number) =>
  ({ type: "message", message: { role: "assistant", model, timestamp: Date.parse(OFF_PEAK), usage: { input, cacheRead, output, cacheWrite: 0 } } });

test("summarizes a session and tolerates a half-written last line", () => {
  const lines = [
    { type: "session", id: "s1", timestamp: OFF_PEAK, cwd: "/w" },
    { type: "model_change", provider: "team", modelId: "scout" },
    { type: "message", message: { role: "system", toolsAdded: [{ name: "read" }, { name: "mcp__t3-code__a" }, { name: "mcp__t3_code__a" }] } },
    assistant("deepseek-flash", 1000, 0, 10),
    assistant("deepseek-flash", 0, 0, 0),
    assistant("deepseek-flash", 200, 1000, 20),
    assistant("mystery", 5, 5, 5),
  ].map((line) => JSON.stringify(line));
  const session = parseSession([...lines, '{"type":"mess'].join("\n"));
  assert.ok(session);
  const { cost, ...rest } = session;
  assert.deepEqual(rest, {
    id: "s1", startedAt: OFF_PEAK, cwd: "/w", selected: "team/scout",
    calls: 3, miss: 1205, hit: 1005, output: 35, compactions: 0, compactionCost: 0,
    branchSummaries: 0, branchSummaryCost: 0, unpricedCalls: 1, startTokens: 1000, declaredTools: 2, maxContext: 1200,
  });
  near(cost.total, (1200 * 0.15 + 1000 * 0.003 + 30 * 0.6) / 1e6);
});

test("adds a compaction to the cost at its own model's price", () => {
  const compaction = { type: "compaction", id: "c1", timestamp: OFF_PEAK, usage: { input: 1000, output: 100, cacheRead: 0, cacheWrite: 0 } };
  const parse = (entry?: object) => parseSession([assistant("deepseek-flash", 1000, 0, 10), ...(entry ? [entry] : [])].map((entry) => JSON.stringify(entry)).join("\n"));
  const answers = parse()!.cost.total;
  const flash = (1000 * 0.15 + 100 * 0.6) / 1e6;
  const pro = (1000 * 0.66 + 100 * 1.98) / 1e6;
  for (const [entry, expected] of [[{ ...compaction, details: { summaryModel: "deepseek-v4-pro" } }, pro], [compaction, flash]] as const) {
    const session = parse(entry)!;
    near(session.compactionCost, expected);
    near(session.cost.total, answers + expected);
    assert.deepEqual([session.calls, session.compactions, session.miss], [1, 1, 1000]);
  }
});

test("counts branch summaries, standalone usage entries, and mid-session model switches", () => {
  const lines = [
    { type: "session", id: "s2", timestamp: OFF_PEAK, cwd: "/w" },
    { type: "model_change", provider: "deepseek", modelId: "deepseek-flash" },
    assistant("deepseek-flash", 1000, 0, 10),
    { type: "model_change", provider: "deepseek", modelId: "deepseek-v4-pro" },
    { type: "branch_summary", id: "b1", timestamp: OFF_PEAK, usage: { input: 1000, output: 100, cacheRead: 0, cacheWrite: 0 } },
    { type: "usage", kind: "cache_warm", timestamp: OFF_PEAK, model: "deepseek-v4-pro", usage: { input: 1000, output: 0, cacheRead: 0, cacheWrite: 0 } },
  ].map((line) => JSON.stringify(line)).join("\n");
  const session = parseSession(lines)!;
  const answerCost = (1000 * 0.15 + 10 * 0.6) / 1e6;
  const branchCost = (1000 * 0.15 + 100 * 0.6) / 1e6;
  const warmCost = (1000 * 0.66) / 1e6;
  assert.equal(session.selected, "deepseek/deepseek-flash, deepseek/deepseek-v4-pro");
  assert.equal(session.calls, 1);
  assert.equal(session.branchSummaries, 1);
  near(session.branchSummaryCost, branchCost);
  near(session.cost.total, answerCost + branchCost + warmCost);
});

test("ignores a session without model calls", () => {
  assert.equal(parseSession(JSON.stringify({ type: "session", id: "s" })), undefined);
});

test("parseReportArgs validates --days and handles defaults", () => {
  const parsed = parseReportArgs(["--days", "7", "--json"], { PI_CODING_AGENT_DIR: "/pi" });
  assert.equal(parsed.days, 7);
  assert.equal(parsed.json, true);
  assert.equal(parsed.explicitDir, false);
  assert.equal(parsed.dir, join("/pi", "sessions"));

  for (const bad of ["0", "NaN", "Infinity", "", "abc"]) {
    assert.throws(() => parseReportArgs(["--days", bad]), /finite positive number/, bad);
  }
  assert.throws(() => parseReportArgs(["--days=-3"]), /finite positive number/);
  assert.throws(() => parseReportArgs(["--unknown"]));
});

test("filterByDays compares instants across timezones and drops undated sessions", () => {
  const make = (id: string, startedAt: string) =>
    parseSession([JSON.stringify({ type: "session", id, timestamp: startedAt }), JSON.stringify(assistant("deepseek-flash", 10, 0, 1))].join("\n"))!;
  const sessions = [
    make("old", "2026-12-10T00:00:00Z"),
    make("offset-in", "2026-12-17T00:30:00+02:00"), // 2026-12-16T22:30:00Z
    make("undated", ""),
  ];
  const now = Date.parse("2026-12-17T12:00:00Z");
  assert.deepEqual(filterByDays(sessions, 1, now).map((s) => s.id), ["offset-in"]);
  assert.deepEqual(filterByDays(sessions, undefined, now).map((s) => s.id), ["old", "offset-in", "undated"]);
});

test("report CLI handles --json, valid sessions, and missing explicit --dir cleanly", () => {
  const dir = mkdtempSync(join(tmpdir(), "pi-report-"));
  try {
    writeFileSync(
      join(dir, "s.jsonl"),
      [JSON.stringify({ type: "session", id: "cli-1", timestamp: OFF_PEAK }), JSON.stringify(assistant("deepseek-flash", 100, 0, 10))].join("\n"),
    );
    const out = execFileSync(process.execPath, ["src/report.ts", "--dir", dir, "--json"], { encoding: "utf8" });
    const rows = JSON.parse(out) as { id: string; calls: number }[];
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.id, "cli-1");

    const missing = join(dir, "does-not-exist");
    assert.throws(
      () => execFileSync(process.execPath, ["src/report.ts", "--dir", missing], { encoding: "utf8", stdio: "pipe" }),
      (error: { status?: number; stderr?: string }) => error.status === 1 && /Session directory not found/.test(error.stderr ?? ""),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
