import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CompactionDetails } from "./compaction.ts";
import { costOf, type Cost, type Tokens } from "./pricing.ts";

/** T3 records these aliases as active tools, but hides them from the request sent to the model. */
const T3_HIDDEN_ALIAS_PREFIX = "mcp__t3_code__";

export type Session = {
  readonly id: string;
  readonly startedAt: string;
  readonly cwd: string;
  /** What was selected: a physical model, or a role such as `team/scout`. */
  readonly selected: string;
  /** Answers from the model. Compactions are counted separately. */
  readonly calls: number;
  /** Tokens of the answers only, so a compaction does not look like a broken cache. */
  readonly miss: number;
  readonly hit: number;
  readonly output: number;
  /** Everything that was paid for, compactions and branch summaries included. */
  readonly cost: Cost;
  readonly compactions: number;
  /** The part of `cost.total` spent on compactions. */
  readonly compactionCost: number;
  readonly branchSummaries: number;
  /** The part of `cost.total` spent on branch summaries. */
  readonly branchSummaryCost: number;
  /** Calls to models without a known price. Their tokens count, their cost does not. */
  readonly unpricedCalls: number;
  /** Input tokens of the first request: the fixed price of starting a session. */
  readonly startTokens: number;
  /** Tools sent to the model with the first request. */
  readonly declaredTools: number;
  readonly maxContext: number;
};

type Usage = { input: number; output: number; cacheRead: number; cacheWrite?: number };
type Entry = {
  type?: string;
  id?: string;
  timestamp?: string;
  cwd?: string;
  provider?: string;
  modelId?: string;
  /** Model on a standalone `usage` entry (for example `cache_warm`). */
  model?: string;
  /** On a compaction, branch summary, or usage entry. An answer has its usage inside `message`. */
  usage?: Usage;
  details?: Partial<CompactionDetails>;
  message?: { role?: string; model?: string; timestamp?: number; usage?: Usage; toolsAdded?: { name: string }[] };
};

function parseEntries(jsonl: string): Entry[] {
  return jsonl.split("\n").flatMap((line) => {
    try {
      return line.trim() === "" ? [] : [JSON.parse(line) as Entry];
    } catch {
      return []; // A running session can end in a half-written line.
    }
  });
}

const tokensOf = (usage: Usage): Tokens => ({ miss: usage.input + (usage.cacheWrite ?? 0), hit: usage.cacheRead, output: usage.output });

/** Parse one Pi session file. Returns undefined when it holds no model calls. */
export function parseSession(jsonl: string): Session | undefined {
  let header: Entry = {};
  const selectedModels = new Set<string>();
  let calls = 0, miss = 0, hit = 0, output = 0, unpricedCalls = 0;
  let startTokens = 0, declaredTools = 0, maxContext = 0;
  let compactions = 0, compactionCost = 0, branchSummaries = 0, branchSummaryCost = 0, lastModel = "";
  const cost = { miss: 0, hit: 0, output: 0, total: 0 };

  /** Adds one paid call to the cost and returns its price. */
  const pay = (model: string, tokens: Tokens, at: string | number | undefined): number => {
    const priced = costOf(model, tokens, new Date(at ?? 0));
    if (priced === undefined) {
      unpricedCalls++;
      return 0;
    }
    cost.miss += priced.miss;
    cost.hit += priced.hit;
    cost.output += priced.output;
    cost.total += priced.total;
    return priced.total;
  };

  for (const entry of parseEntries(jsonl)) {
    if (entry.type === "session") header = entry;
    if (entry.type === "model_change" && entry.provider && entry.modelId) {
      selectedModels.add(`${entry.provider}/${entry.modelId}`);
    }
    if (entry.type === "compaction" && entry.usage !== undefined) {
      compactions++;
      // Sessions recorded without our extension do not say which model it was.
      compactionCost += pay(entry.details?.summaryModel ?? lastModel, tokensOf(entry.usage), entry.timestamp);
    }
    if (entry.type === "branch_summary" && entry.usage !== undefined) {
      branchSummaries++;
      branchSummaryCost += pay(entry.details?.summaryModel ?? lastModel, tokensOf(entry.usage), entry.timestamp);
    }
    if (entry.type === "usage" && entry.usage !== undefined) {
      pay(entry.model ?? lastModel, tokensOf(entry.usage), entry.timestamp);
    }
    const message = entry.message;
    if (message?.role === "system" && declaredTools === 0) {
      declaredTools = message.toolsAdded?.filter((tool) => !tool.name.startsWith(T3_HIDDEN_ALIAS_PREFIX)).length ?? 0;
    }
    if (message?.role !== "assistant" || message.usage === undefined) continue;

    const tokens = tokensOf(message.usage);
    const context = tokens.miss + tokens.hit;
    if (context + tokens.output === 0) continue; // Failed or aborted before the model answered.
    if (calls++ === 0) startTokens = context;
    miss += tokens.miss;
    hit += tokens.hit;
    output += tokens.output;
    maxContext = Math.max(maxContext, context);
    lastModel = message.model ?? "";
    pay(lastModel, tokens, message.timestamp ?? entry.timestamp);
  }
  if (calls === 0) return undefined;
  const selected = selectedModels.size === 0 ? "unknown" : [...selectedModels].join(", ");
  return {
    id: header.id ?? "unknown", startedAt: header.timestamp ?? "", cwd: header.cwd ?? "", selected,
    calls, miss, hit, output, cost, compactions, compactionCost, branchSummaries, branchSummaryCost, unpricedCalls, startTokens, declaredTools, maxContext,
  };
}

function compareStartedAt(a: string, b: string): number {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return ta - tb;
  return a.localeCompare(b);
}

/** All sessions under a Pi session directory, oldest first. */
export function readSessions(dir: string): Session[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".jsonl"))
    .map((file) => parseSession(readFileSync(join(dir, file), "utf8")))
    .filter((session) => session !== undefined)
    .sort((a, b) => compareStartedAt(a.startedAt, b.startedAt));
}
