# 001: T3's tools dominate the starting prompt

**Date:** 2026-12-25 · **Pi:** 1.11.0 · **Model:** deepseek-flash (V4.1-Flash-1214), low thinking

## Observation

22 recorded Pi sessions started at about 23k input tokens each. T3 Code's 85–92 tool definitions made up about 80% of that prompt by characters. The sessions used one of those tools (`link_pull_request`).

## Cause

T3's Pi extension defers most of its tools behind `tool_search`, except when the model uses the `openai-completions` API. It then declares every tool, because some gateways silently drop calls to undeclared tools. Pi reaches DeepSeek through that API.

## Hypothesis

Deferring the tools for DeepSeek too lowers cost without lowering the success rate, and the model still finds a hidden tool when it needs one.

## Change

After T3 adds its tools, remove all but four from the declared set. They stay registered, so `tool_search` can load them. Tools loaded this way are read back from the session history, so they survive later prompts, restarts and forks.

## Method

`npm run bench:prefix`: the real Pi, T3's real extension and its recorded tool catalog, a fake T3 tool server, and live DeepSeek Flash. Two tasks, three runs per arm.

- **code:** fix a one-line bug and run its check. Needs no T3 tool.
- **hidden:** show an HTML chart in the chat. Needs a T3 tool the harness hides.

## Result

| Task | Arm | Passed | Start tokens | Mean cost | Change |
|---|---|---|---|---|---|
| code | baseline | 3/3 | 22,418 | $0.00368 | |
| code | harness | 3/3 | 4,427 | $0.00080 | **−78%** |
| hidden | baseline | 3/3 | 22,419 | $0.00457 | |
| hidden | harness | 3/3 | 4,428 | $0.00207 | **−55%** |

Costs use off-peak rates. In all three hidden runs the model called `tool_search` first and found the right tool.

## Limits

- Three runs of two small tasks can show a large cost change, but not a small change in success rate.
- The saving is a fixed amount per session, so its share shrinks in long sessions. Across the 22 recorded sessions, the T3 tools were roughly 13% of cost.
- Loading a hidden tool changes the tool list at the start of the prompt, so that one request misses the cache for the whole conversation. Late in a long session this can cost more than it saved.
- The T3 server was fake. Tool behaviour was not tested, only discovery and selection.

## Learned

- **Look at the request before optimizing it.** The problem was in an integration, not in the prompt or the agent loop.
- **The baseline can be wrong.** `--no-extensions` also disables Pi's built-in `tool_search`, which made T3 declare everything and led to a false conclusion about roles. The final baseline restores it.
- **The transcript is not the request.** T3 records hidden alias tools as active, so counting recorded tools overstated what the model saw. The integration test checks the actual HTTP request instead.

## Custom roles in T3

A Pi [virtual model](https://pi.dev) can act as a role with its own name, model and thinking level.

- Pi returns it in the model list that T3 reads, and it can be selected.
- T3 defers its tools for virtual models without this harness, because their API type is not `openai-completions`.
- T3 lists it as a Pi model and offers it for delegation, after its next model refresh (about 5 minutes here). Running a delegated task on a role has not been tested yet.
