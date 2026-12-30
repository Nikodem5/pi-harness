/** Runs the real Pi with T3's real extension against a fake T3 tool server and a scripted model. */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const T3_EXTENSION = join(homedir(), ".t3", "caches", "pi-t3-mcp-extension.ts");
export const hasT3Extension = existsSync(T3_EXTENSION);

const PI = join(REPO, "node_modules", "@earendil-works", "pi-coding-agent");
const PI_CLI = join(PI, (JSON.parse(readFileSync(join(PI, "package.json"), "utf8")) as { bin: { pi: string } }).bin.pi);

export type McpTool = { name: string; description?: string; inputSchema: Record<string, unknown> };
export type ChatRequest = { messages: { role: string; content?: unknown }[]; tools?: { function: { name: string } }[] };
export type Reply = { text: string } | { call: string; args: Record<string, unknown> };

async function readJson(request: IncomingMessage): Promise<any> {
  let body = "";
  for await (const chunk of request) body += chunk;
  return JSON.parse(body);
}

async function listen(server: Server) {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

export function startFakeT3(tools: McpTool[]) {
  return listen(createServer(async (request, response) => {
    const { id, method, params } = await readJson(request);
    if (id === undefined) return void response.writeHead(202).end();
    const result =
      method === "initialize" ? { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "fake-t3", version: "0" } }
      : method === "tools/list" ? { tools }
      : { content: [{ type: "text", text: `ran ${params?.name}` }] };
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id, result }));
  }));
}

/** An OpenAI-compatible endpoint that plays back `replies` and records every request. */
export async function startFakeModel(replies: Reply[]) {
  const requests: ChatRequest[] = [];
  const server = await listen(createServer(async (request, response) => {
    requests.push(await readJson(request));
    const reply = replies[requests.length - 1] ?? { text: "done" };
    const delta = "text" in reply
      ? { content: reply.text }
      : { tool_calls: [{ index: 0, id: `call_${requests.length}`, type: "function", function: { name: reply.call, arguments: JSON.stringify(reply.args) } }] };
    const send = (value: unknown) => response.write(`data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", model: "fake", ...(value as object) })}\n\n`);
    response.writeHead(200, { "content-type": "text/event-stream" });
    send({ choices: [{ index: 0, delta: { role: "assistant", ...delta }, finish_reason: null }] });
    send({ choices: [{ index: 0, delta: {}, finish_reason: "text" in reply ? "stop" : "tool_calls" }], usage: { prompt_tokens: 100, completion_tokens: 5, total_tokens: 105 } });
    response.end("data: [DONE]\n\n");
  }));
  return { ...server, requests };
}

/** An isolated Pi config directory whose only model is the fake one. */
export function writeAgentDir(dir: string, modelUrl: string, packages: string[]) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "settings.json"), JSON.stringify({ packages, defaultProvider: "fake", defaultModel: "fake" }));
  writeFileSync(join(dir, "models.json"), JSON.stringify({
    providers: { fake: { baseUrl: modelUrl, apiKey: "none", api: "openai-completions", models: [{ id: "fake", contextWindow: 1_000_000 }] } },
  }));
}

export type RunOptions = {
  cwd: string;
  session: string;
  prompts: string[];
  t3Url?: string;
  extension?: string;
  agentDir?: string;
  args?: string[];
  timeoutMs?: number;
};

/** Launches Pi in RPC mode and sends prompts one at a time. `/compact` compacts. */
export async function runPi({ cwd, session, t3Url, extension = t3Url ? T3_EXTENSION : undefined, prompts, agentDir, args = [], timeoutMs = 40_000 }: RunOptions): Promise<void> {
  const cliArgs = [PI_CLI, "--mode", "rpc", "--session", session, ...args, ...(extension ? ["--extension", extension] : [])];
  const child = spawn(process.execPath, cliArgs, {
    cwd,
    env: {
      ...process.env,
      ...(agentDir === undefined ? {} : { PI_CODING_AGENT_DIR: agentDir }),
      ...(t3Url === undefined ? {} : {
        T3_MCP_URL: t3Url, T3_MCP_BEARER_TOKEN: "fake", T3_MCP_BROWSER_TOOLS: "1",
        T3_PI_RUNTIME_MODE: "full-access", T3_PI_MCP_EXTENSION_PATH: extension ?? T3_EXTENSION,
      }),
    },
  });
  const pending = [...prompts];
  let stderr = "", buffer = "", failure: string | undefined;
  await new Promise<void>((done, fail) => {
    const timer = setTimeout(() => { failure = "timed out"; child.kill(); }, timeoutMs);
    const next = () => {
      const message = pending.shift();
      if (message === undefined) child.stdin.end();
      else child.stdin.write(`${JSON.stringify(message === "/compact" ? { type: "compact" } : { type: "prompt", message })}\n`);
    };
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      for (let end = buffer.indexOf("\n"); end >= 0; end = buffer.indexOf("\n")) {
        const event = JSON.parse(buffer.slice(0, end)) as { type: string; command?: string; success?: boolean; error?: string };
        buffer = buffer.slice(end + 1);
        if (event.type === "agent_settled" || (event.command === "compact" && event.success)) next();
        if (event.type === "extension_error" || (event.type === "response" && event.success === false)) {
          failure = JSON.stringify(event);
          child.kill();
        }
      }
    });
    child.on("error", fail);
    child.on("close", (code) => {
      clearTimeout(timer);
      if (failure !== undefined || code !== 0) fail(new Error(`Pi failed: ${failure ?? `exit ${code}`}\n${stderr}`));
      else done();
    });
    next();
  });
}
