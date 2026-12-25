/**
 * Keeps T3 Code's optional tools out of the prompt until the model asks for one.
 *
 * T3's own Pi extension defers most of its tools, but declares all of them up front for models
 * that use the `openai-completions` API, which includes DeepSeek. This undoes that. The removed
 * tools stay registered as `deferred`, so `tool_search` can still find and load them.
 */
export const T3_PREFIX = "mcp__t3-code__";

/** T3 tools worth declaring in every session. */
export const ALWAYS_DECLARED: readonly string[] = [
  // The three tools T3 itself never defers.
  "orchestrator_capabilities",
  "delegate_task",
  "task_status",
  // The only T3 tool used in the 22 sessions measured in docs/experiments/001.
  "link_pull_request",
].map((name) => T3_PREFIX + name);

export type FilterInput = {
  /** Tools currently declared to the model. */
  readonly active: readonly string[];
  /** Tools `tool_search` has loaded on this session branch. */
  readonly loaded: ReadonlySet<string>;
};

/** The tools to declare, in their original order so the cached prompt prefix stays stable. */
export function filterTools({ active, loaded }: FilterInput): string[] {
  // Without tool_search, a removed tool would be unreachable.
  if (!active.includes("tool_search")) return [...active];
  return active.filter(
    (name) => !name.startsWith(T3_PREFIX) || ALWAYS_DECLARED.includes(name) || loaded.has(name),
  );
}

/** Tool names reported by a `tool_search` result, or none for any other shape. */
export function loadedBySearch(toolName: string, details: unknown): string[] {
  if (toolName !== "tool_search" || typeof details !== "object" || details === null) return [];
  const loaded = (details as { loaded?: unknown }).loaded;
  return Array.isArray(loaded) ? loaded.filter((name) => typeof name === "string") : [];
}
