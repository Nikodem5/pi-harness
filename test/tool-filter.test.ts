import assert from "node:assert/strict";
import { test } from "node:test";
import { filterTools, loadedBySearch, T3_PREFIX } from "../src/tool-filter.ts";

const t3 = (name: string) => T3_PREFIX + name;
const none = new Set<string>();

test("drops optional T3 tools and keeps everything else in order", () => {
  const active = ["read", t3("delegate_task"), t3("html_render"), "tool_search", "mcp__github__search"];
  assert.deepEqual(filterTools({ active, loaded: none }), ["read", t3("delegate_task"), "tool_search", "mcp__github__search"]);
});

test("keeps a T3 tool that tool_search loaded", () => {
  const active = ["tool_search", t3("html_render"), t3("t3_theme_set")];
  assert.deepEqual(filterTools({ active, loaded: new Set([t3("html_render")]) }), ["tool_search", t3("html_render")]);
});

test("changes nothing when tool_search is unavailable", () => {
  const active = ["read", t3("html_render")];
  assert.deepEqual(filterTools({ active, loaded: none }), active);
});

test("never adds a tool that was not active", () => {
  assert.deepEqual(filterTools({ active: ["read", "tool_search"], loaded: new Set([t3("html_render")]) }), ["read", "tool_search"]);
});

test("reads loaded tools only from well-formed tool_search results", () => {
  assert.deepEqual(loadedBySearch("tool_search", { loaded: ["a", 1, "b"] }), ["a", "b"]);
  assert.deepEqual(loadedBySearch("bash", { loaded: ["a"] }), []);
  for (const details of [undefined, null, "x", {}, { loaded: "a" }]) assert.deepEqual(loadedBySearch("tool_search", details), []);
});
