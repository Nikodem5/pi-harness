# pi-toolbelt

[![check](https://github.com/Nikodem5/pi-toolbelt/actions/workflows/check.yml/badge.svg)](https://github.com/Nikodem5/pi-toolbelt/actions/workflows/check.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Makes [Pi](https://pi.dev) the best harness it can be for DeepSeek, built in the open and backed by experiments. Other model providers may follow.

## Why

Pi is small on purpose and leaves the rest to extensions. But an extension can look useful and still make an agent slower, more expensive or worse at its job, and that is hard to notice by using it.

So everything here comes with the reason it exists, and claims about cost, speed or quality are tested in [published experiments](docs/experiments/README.md), which also say where it doesn't help.

## What's inside

| Tool | What it does | Result |
|---|---|---|
| [Tool filter](docs/tool-filter.md) | Hides T3 Code's optional tools until the model needs one | First request 22.4k → 4.4k tokens; [short coding task 78% cheaper](docs/experiments/001-t3-tool-prefix.md) |
| [Usage report](docs/usage-report.md) | Shows what your Pi sessions cost, per session and model | Counts DeepSeek's off-peak discount, which Pi's own figures ignore |
| [Compaction record](docs/design.md#compaction-record) | Saves which model wrote each session summary | Lets the usage report price summaries |

The project is young, and more tools are on the way. [Suggest one](https://github.com/Nikodem5/pi-toolbelt/issues/new/choose).

Looking for the factory that turns an idea into a reviewed pull request? It has its own project: [ticket-factory](https://github.com/Nikodem5/ticket-factory).

## Install

```bash
pi install git:github.com/Nikodem5/pi-toolbelt
```

It works in new sessions, with nothing to configure. To try it once without installing, run `pi -e git:github.com/Nikodem5/pi-toolbelt`. To remove it, run `pi remove git:github.com/Nikodem5/pi-toolbelt`.

## Compatibility

| | Tested with |
|---|---|
| Pi | 1.11.0 |
| Node.js | 24 or newer |
| Models | DeepSeek Flash in live benchmarks |
| Systems | Windows for everything; Linux in CI for unit and real-Pi integration tests |

## Documentation

- [Tool filter](docs/tool-filter.md)
- [Usage report](docs/usage-report.md)
- [Glossary](GLOSSARY.md)
- [Design decisions](docs/design.md)
- [Experiments](docs/experiments/README.md): how changes are tested, and all results
- [Changelog](CHANGELOG.md)

## Contributing

Bug reports, ideas and experiments are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). For security problems, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
