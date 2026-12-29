# Tool filter

Hides T3 Code's optional tools until the model needs one, so they don't fill every request.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/001-results-dark.svg">
  <img src="assets/001-results-light.svg" alt="First request: 22,418 tokens without the tool filter, 4,427 with it. Mean cost: $0.00368 to $0.00080 on a coding task, $0.00457 to $0.00207 on a task that needs a hidden tool.">
</picture>

Three live runs per bar on DeepSeek Flash, at off-peak prices. All runs passed. [Method, ranges and limits](experiments/001-t3-tool-prefix.md).

## Why

A model remembers nothing between calls, so an agent sends the whole prompt again every time. Whatever sits at the start of that prompt is paid for on every call.

T3 Code gives Pi 85–92 extra tools. For models that use the `openai-completions` API, such as DeepSeek, it describes all of them in every request. In 22 recorded sessions, those descriptions made up about 80% of the first prompt, and only one of the tools was ever used.

## How it works

```mermaid
flowchart LR
  T3[T3 Code adds its tools] --> F{Tool filter}
  F -->|4 core tools| M[Request to the model]
  F -->|all others| S[Hidden, still searchable]
  M -->|tool_search| S
  S -->|the found tool, for the rest of the session| M
```

There is nothing to configure. [Design decisions](design.md#tool-filter) explains the details.

## When it doesn't help

- **Long sessions save a smaller share.** The saving is roughly fixed, so it was an estimated 41–75% of the cost in sessions of up to 12 calls, but 6–12% in most sessions of over 20.
- **Needing a hidden tool late can cost more than it saves.** Loading one changes the start of the prompt, so the whole conversation misses the cache once. [The break-even point](experiments/001-t3-tool-prefix.md#break-even) is about 25k tokens of context at call 20.
- **Without T3 Code**, the filter does nothing.
