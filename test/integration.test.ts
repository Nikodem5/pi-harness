import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { ALWAYS_DECLARED, T3_PREFIX } from "../src/tool-filter.ts";
import { hasT3Extension, REPO, runPi, startFakeModel, startFakeT3, T3_EXTENSION, writeAgentDir, type ChatRequest, type McpTool, type Reply } from "./pi-lab.ts";

const tool = (name: string, description: string): McpTool => ({ name, description, inputSchema: { type: "object", properties: {} } });
const CATALOG = [
  ...ALWAYS_DECLARED.map((name) => tool(name.slice(T3_PREFIX.length), "core")),
  tool("html_render", "Render an html page as a visual"),
  ...Array.from({ length: 40 }, (_, i) => tool(`filler_${i}`, `Unrelated number ${i}`)),
];
const ROLE = join(REPO, "test", "fixtures", "role.ts");
const FAKE_T3 = join(REPO, "test", "fixtures", "fake-t3.ts");
const RENDER = `${T3_PREFIX}html_render`;
const names = (request: ChatRequest | undefined) => (request?.tools ?? []).map((t) => t.function.name);
const t3Names = (request: ChatRequest | undefined) => names(request).filter((name) => name.startsWith(T3_PREFIX));

async function lab(packages: string[], replies: Reply[], runs: string[][], args: string[] = [], extension?: string) {
  const root = mkdtempSync(join(tmpdir(), "pi-toolbelt-"));
  const cwd = join(root, "work");
  mkdirSync(cwd);
  const t3 = extension ? await startFakeT3(CATALOG) : undefined;
  const model = await startFakeModel(replies);
  try {
    writeAgentDir(join(root, "agent"), model.url, packages);
    for (const prompts of runs) {
      await runPi({ cwd, session: join(root, "s.jsonl"), t3Url: t3?.url, extension, agentDir: join(root, "agent"), prompts, args });
    }
    const entries = readFileSync(join(root, "s.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
    return { requests: model.requests, entries };
  } finally {
    t3?.close();
    model.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
}

async function assertToolFilterSuite(t: TestContext, extension: string) {
  await Promise.all([
    t.test("without pi-toolbelt, T3 declares its whole catalog", async () => {
      const { requests: [first] } = await lab([], [], [["hi"]], [], extension);
      assert.equal(t3Names(first).length, CATALOG.length);
    }),
    t.test("T3 already defers its tools for a role (virtual model), with or without pi-toolbelt", async () => {
      for (const packages of [[ROLE], [ROLE, REPO]]) {
        const { requests: [first] } = await lab(packages, [], [["hi"]], ["--model", "lab/role"], extension);
        const declared = names(first).filter((name) => /t3.code/.test(name));
        assert.ok(declared.length <= 3, `declared: ${declared.join(" ")}`);
        assert.ok(names(first).includes("tool_search"));
      }
    }),
    t.test("with pi-toolbelt, only core tools are declared, and a searched tool loads and stays", async () => {
      const { requests } = await lab(
        [REPO],
        [{ call: "tool_search", args: { query: "render html page visual", limit: 1 } }, { call: RENDER, args: {} }, { text: "rendered" }],
        [["show me", "again"], ["after a restart"]],
        [],
        extension,
      );
      assert.equal(requests.length, 5);
      assert.deepEqual(t3Names(requests[0]).sort(), [...ALWAYS_DECLARED].sort());
      assert.ok(names(requests[0]).includes("tool_search") && names(requests[0]).includes("bash"));
      const expected = [...ALWAYS_DECLARED, RENDER].sort();
      for (const request of requests.slice(1)) assert.deepEqual(t3Names(request).sort(), expected);
      assert.match(JSON.stringify(requests[2]?.messages.at(-1)), /ran html_render/);

      // DeepSeek caches by prefix, so later requests must only append.
      for (const [i, request] of requests.entries()) {
        if (i < 2) continue; // Request 1 legitimately changes the tool list.
        const before = requests[i - 1]!;
        assert.deepEqual(request.tools, before.tools, `tools changed at request ${i}`);
        assert.deepEqual(request.messages.slice(0, before.messages.length), before.messages, `history rewritten at request ${i}`);
      }
    }),
  ]);
}

test("pi-toolbelt with real Pi", { concurrency: true }, async (t) => {
  await Promise.all([
    t.test("a compaction names its model, also for a role, and keeps earlier file lists", async () => {
      const long = "word ".repeat(20_000); // Pi keeps the last 20k tokens, so "hi" gets summarized.
      for (const args of [[], ["--model", "lab/role"]]) {
        const replies = [{ call: "read", args: { path: "notes.txt" } }];
        const { entries } = await lab([ROLE, REPO], replies, [["hi", long, "/compact", long, "/compact"]], args, FAKE_T3);
        const compactions = entries.filter((entry) => entry.type === "compaction");
        assert.equal(compactions.length, 2);
        for (const { usage, details } of compactions) {
          assert.ok(usage.output > 0);
          assert.deepEqual(details, { readFiles: ["notes.txt"], modifiedFiles: [], summaryModel: "fake" });
        }
      }
    }),
    t.test("with fake T3 extension", { concurrency: true }, (sub) => assertToolFilterSuite(sub, FAKE_T3)),
  ]);
});

const realT3Options = { skip: hasT3Extension ? false : "T3 Code's Pi extension is not on this machine", concurrency: true };
test("with T3's real extension", realT3Options, (t) => assertToolFilterSuite(t, T3_EXTENSION));
