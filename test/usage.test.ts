import assert from "node:assert/strict";
import { test } from "node:test";
import { costOf, isPeak } from "../src/pricing.ts";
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
    { type: "model_change", provider: "harness", modelId: "scout" },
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
    id: "s1", startedAt: OFF_PEAK, cwd: "/w", selected: "harness/scout",
    calls: 3, miss: 1205, hit: 1005, output: 35, compactions: 0, compactionCost: 0, unpricedCalls: 1, startTokens: 1000, declaredTools: 2, maxContext: 1200,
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

test("ignores a session without model calls", () => {
  assert.equal(parseSession(JSON.stringify({ type: "session", id: "s" })), undefined);
});
