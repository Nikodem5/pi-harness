/**
 * Live A/B of the T3 tool filter on DeepSeek Flash. Needs the package installed in Pi, a DeepSeek
 * key, and one recorded T3 session to take the real tool catalog from. Spends real money (cents).
 *
 *   baseline:  T3's extension and Pi's tool_search, without installed packages. tool_search has to
 *             be added back because --no-extensions disables built-in extensions as well.
 *   pi-toolbelt: the installed configuration
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { parseSession } from "../src/sessions.ts";
import { T3_PREFIX } from "../src/tool-filter.ts";
import { REPO, runPi, startFakeT3, type McpTool } from "../test/pi-lab.ts";

const REPEATS = 3;
const ARMS = { baseline: ["--no-extensions", "--extension", "builtin:tool-search"], "pi-toolbelt": [] } as const;
const TASKS = {
  // Uses only built-in tools: the common case.
  code: {
    prompt: "sum.js has a bug. Fix it, run `node check.js` to verify, then answer in one sentence.",
    passed: (_calls: string[], cwd: string) => readFileSync(join(cwd, "sum.js"), "utf8").includes("+"),
  },
  // Needs a T3 tool that pi-toolbelt hides: does the model find it?
  hidden: {
    prompt: "Show me a visual here in the chat: a small HTML bar chart with values 3, 5 and 8.",
    passed: (calls: string[]) => calls.includes(`${T3_PREFIX}html_render`),
  },
};

function recordedCatalog(): McpTool[] {
  const dir = join(homedir(), ".pi", "agent", "sessions");
  let best: McpTool[] = [];
  for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".jsonl"))) {
    for (const line of readFileSync(join(dir, file), "utf8").split("\n")) {
      if (!line.includes('"toolsAdded"')) continue;
      const added = (JSON.parse(line).message?.toolsAdded ?? []) as { name: string; description: string; parameters: Record<string, unknown> }[];
      const tools = added.filter((t) => t.name.startsWith(T3_PREFIX)).map((t) => ({ name: t.name.slice(T3_PREFIX.length), description: t.description, inputSchema: t.parameters }));
      if (tools.length > best.length) best = tools;
    }
  }
  if (best.length === 0) throw new Error("No recorded T3 session to take the tool catalog from.");
  return best;
}

const root = mkdtempSync(join(tmpdir(), "pi-bench-"));
const t3 = await startFakeT3(recordedCatalog());
try {
  const jobs = Object.entries(TASKS).flatMap(([task, spec]) =>
    Object.entries(ARMS).flatMap(([arm, args]) => Array.from({ length: REPEATS }, (_, run) => ({ task, spec, arm, args: [...args], run }))));
  const rows = await Promise.all(jobs.map(async ({ task, spec, arm, args, run }) => {
    const id = `${task}-${arm}-${run}`;
    const cwd = join(root, id);
    const session = join(root, `${id}.jsonl`);
    mkdirSync(cwd);
    writeFileSync(join(cwd, "sum.js"), "module.exports = (a, b) => a - b;\n");
    writeFileSync(join(cwd, "check.js"), "require('node:assert').equal(require('./sum.js')(2, 3), 5); console.log('ok');\n");
    let error = "";
    await runPi({ cwd, session, t3Url: t3.url, prompts: [spec.prompt], args: [...args, "--model", "deepseek/deepseek-flash:low"], timeoutMs: 75_000 })
      .catch((cause: Error) => { error = cause.message.slice(0, 200); });
    const jsonl = readFileSync(session, "utf8");
    const calls = [...jsonl.matchAll(/"type":"toolCall","id":"[^"]*","name":"([^"]+)"/g)].map((match) => match[1]!);
    const usage = parseSession(jsonl);
    return { task, arm, run, passed: error === "" && spec.passed(calls, cwd), error, calls, usage };
  }));
  mkdirSync(join(REPO, "bench", "results"), { recursive: true });
  writeFileSync(join(REPO, "bench", "results", `t3-prefix-${Date.now()}.json`), JSON.stringify(rows, null, 2));
  console.table(rows.map((row) => ({
    task: row.task, arm: row.arm, passed: row.passed, "start tok": row.usage?.startTokens, calls: row.usage?.calls,
    uncached: row.usage?.miss, cached: row.usage?.hit, output: row.usage?.output, "cost $": row.usage?.cost.total.toFixed(5),
    tools: row.calls.map((name) => name.replace(T3_PREFIX, "t3:")).join(" ").slice(0, 90), error: row.error.slice(0, 60),
  })));
} finally {
  t3.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}
