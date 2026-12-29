# pi-thrift

[![check](https://github.com/Nikodem5/pi-thrift/actions/workflows/check.yml/badge.svg)](https://github.com/Nikodem5/pi-thrift/actions/workflows/check.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

An extension for the [Pi](https://pi.dev) coding agent that cuts token costs, with every saving measured against a baseline.

In [T3 Code](https://t3.codes) with DeepSeek Flash, it shrinks the first request from 22.4k to 4.4k tokens and makes a short coding task **78% cheaper**. All test tasks still passed.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/001-results-dark.svg">
  <img src="docs/assets/001-results-light.svg" alt="First request: 22,418 tokens without pi-thrift, 4,427 with it. Mean cost: $0.00368 to $0.00080 on a coding task, $0.00457 to $0.00207 on a task that needs a hidden tool.">
</picture>

Three live runs per bar, at DeepSeek's off-peak prices. [Method, ranges and limits](docs/experiments/001-t3-tool-prefix.md).

## Why

A model remembers nothing between calls, so an agent sends the whole prompt again every time. Whatever sits at the start of that prompt is paid for on every call.

T3 Code gives Pi 85–92 extra tools. For models that use the `openai-completions` API, such as DeepSeek, it describes all of them in every request. In 22 recorded sessions, those descriptions made up about 80% of the first prompt, and only one of the tools was ever used.

## Install

```bash
pi install git:github.com/Nikodem5/pi-thrift
```

It works in new sessions, with nothing to configure. To try it once without installing, run `pi -e git:github.com/Nikodem5/pi-thrift`. To remove it, run `pi remove git:github.com/Nikodem5/pi-thrift`.

## Features

| Feature | What it does | Who it helps |
|---|---|---|
| Tool filter | Hides T3 Code's optional tools until the model finds one with Pi's `tool_search` | Pi in T3 Code, with `openai-completions` models |
| Usage report | Shows cost per session and model, including DeepSeek's off-peak discount, which Pi's own figures ignore | Anyone using DeepSeek in Pi |
| Compaction record | Saves which model wrote each summary, so the report can price it | Anyone using the report |

The [usage report guide](docs/usage-report.md) shows how to run it and read it.

## When it doesn't help

- **Long sessions save a smaller share.** The saving is roughly fixed, so it was an estimated 41–75% of the cost in sessions of up to 12 calls, but 6–12% in most sessions of over 20.
- **Needing a hidden tool late can cost more than it saves.** Loading one changes the start of the prompt, so the whole conversation misses the cache once. [The break-even point](docs/experiments/001-t3-tool-prefix.md#break-even) is about 25k tokens of context at call 20.
- **Without T3 Code**, the filter does nothing.

## How it works

```mermaid
flowchart LR
  T3[T3 Code adds its tools] --> F{pi-thrift filter}
  F -->|4 core tools| M[Request to the model]
  F -->|all others| S[Hidden, still searchable]
  M -->|tool_search| S
  S -->|the found tool, for the rest of the session| M
```

[Design decisions](docs/design.md) explains why each part works the way it does.

## Compatibility

| | Tested with |
|---|---|
| Pi | 1.11.0 |
| Node.js | 24 or newer |
| Models | DeepSeek Flash, live. The filter doesn't depend on the model. |
| Systems | Windows for everything; Linux for unit tests |

## Documentation

- [Usage report](docs/usage-report.md)
- [Design decisions](docs/design.md)
- [Experiments](docs/experiments/README.md): how savings are measured, and all results
- [Changelog](CHANGELOG.md)

## Contributing

Bug reports, ideas and experiments are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). For security problems, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
