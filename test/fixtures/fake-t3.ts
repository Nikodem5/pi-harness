import type { ExtensionAPI, ToolDefinition } from "@earendil-works/pi-coding-agent";
import { T3_PREFIX } from "../../src/tool-filter.ts";

const DIRECT_TOOLS = new Set(["orchestrator_capabilities", "delegate_task", "task_status"]);
const EMPTY_SCHEMA = { type: "object", properties: {} } as unknown as ToolDefinition["parameters"];

type McpTool = { name: string; description?: string };

async function rpc(url: string, id: number, method: string, params: Record<string, unknown> = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const payload = (await response.json()) as { result?: unknown };
  return payload.result;
}

/** Minimal stand-in for T3 Code's Pi extension so CI tests real Pi + pi-toolbelt end to end. */
export default async function fakeT3(pi: ExtensionAPI) {
  const url = process.env.T3_MCP_URL;
  if (!url) return;
  let seq = 1;
  await rpc(url, seq++, "initialize");
  const { tools = [] } = ((await rpc(url, seq++, "tools/list")) ?? {}) as { tools?: McpTool[] };

  for (const tool of tools) {
    const toolName = `${T3_PREFIX}${tool.name}`;
    pi.registerTool({
      name: toolName,
      label: tool.name,
      description: tool.description ?? tool.name,
      parameters: EMPTY_SCHEMA,
      exposure: DIRECT_TOOLS.has(tool.name) ? "direct" : "deferred",
      async execute(_toolCallId, params) {
        const result = (await rpc(url, seq++, "tools/call", { name: tool.name, arguments: params })) as {
          content?: { type: "text"; text: string }[];
        };
        return { content: result?.content ?? [], details: { server: "t3-code", tool: tool.name } };
      },
    });
  }

  pi.on("before_agent_start", (_event, ctx) => {
    const eager = ctx.model?.api === "openai-completions";
    const required = ["tool_search", ...(eager ? tools.map((t) => `${T3_PREFIX}${t.name}`) : [])];
    const current = pi.getActiveTools();
    const missing = required.filter((name) => !current.includes(name));
    if (missing.length > 0) pi.setActiveTools([...current, ...missing]);
  });
}
