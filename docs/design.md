# Design decisions

What pi-thrift does, and why it does it that way.

## Tool filter

Code: [`extension.ts`](../src/extension.ts), [`tool-filter.ts`](../src/tool-filter.ts)

**Hide tools instead of removing them.** The model can still reach every T3 tool through `tool_search`. In the benchmark it found the hidden tool in all three runs. Removing tools would save as much, but break the tasks that need them.

**Run after T3 Code.** T3's own extension already hides most of its tools, except for `openai-completions` models. There it declares all of them, because some gateways silently drop calls to undeclared tools. pi-thrift stays safe because a tool found by `tool_search` is declared from the next request on. It runs second because Pi loads extensions passed with `--extension`, as T3's is, before installed packages.

**Keep four tools visible.** Three are the ones T3 itself never hides: `orchestrator_capabilities`, `delegate_task` and `task_status`. The fourth, `link_pull_request`, is the only T3 tool used in the 22 sessions that were measured.

**Do nothing without `tool_search`.** A hidden tool would then be unreachable, so a higher cost is better than a missing tool.

**Keep the original tool order.** DeepSeek bills repeated text at the start of a prompt at a fiftieth of the normal input price on Flash. Reordering the tools would break that match.

**Read loaded tools from the session history.** Keeping them in memory would lose them on a restart and mix them up when a session is forked.

## Usage report

Code: [`sessions.ts`](../src/sessions.ts), [`pricing.ts`](../src/pricing.ts), [`report.ts`](../src/report.ts)

**Calculate cost instead of using Pi's figures.** DeepSeek halves its prices outside peak hours, and Pi's own cost figures don't include that.

**Leave unknown models out of the cost.** Their tokens still count and the report says how many calls had no price. A guessed price would look like a measurement.

**Count only model answers as calls.** Compactions add to the cost, but their tokens are kept apart. Otherwise a compaction would look like a broken cache.

## Compaction record

Code: [`compaction.ts`](../src/compaction.ts)

**Run Pi's own compaction and add the model's name.** Pi saves how many tokens a summary used, but not which model wrote it, so its price is unknown. pi-thrift calls the same Pi function and doesn't change how summaries are written.

**Fall back to Pi on any error.** Then only the model's name is lost, not the summary.

## Tests

**Check the request, not the session file.** T3 records some tools as active that never reach the model. The integration tests run the real Pi and T3's real extension against fake servers, and check the HTTP request itself.
