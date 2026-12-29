import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { compactWithModelName } from "./compaction.ts";
import { filterTools, loadedBySearch } from "./tool-filter.ts";

/** Read from the branch, not kept in memory, so resume, fork and /tree all stay correct. */
function toolsLoadedOnBranch(ctx: ExtensionContext): Set<string> {
  const loaded = new Set<string>();
  for (const entry of ctx.sessionManager.getBranch()) {
    if (entry.type !== "message" || entry.message.role !== "toolResult") continue;
    for (const name of loadedBySearch(entry.message.toolName, entry.message.details)) loaded.add(name);
  }
  return loaded;
}

export default function piToolbelt(pi: ExtensionAPI) {
  // T3 adds its tools in its own before_agent_start handler. T3 is loaded with --extension, which
  // Pi loads before configured packages, so this handler runs after it.
  pi.on("before_agent_start", (_event, ctx) => {
    const active = pi.getActiveTools();
    const next = filterTools({ active, loaded: toolsLoadedOnBranch(ctx) });
    if (next.length !== active.length) pi.setActiveTools(next);
  });

  pi.on("session_before_compact", async (event, ctx) => {
    const compaction = await compactWithModelName(event, ctx, pi.getThinkingLevel());
    return compaction && { compaction };
  });
}
