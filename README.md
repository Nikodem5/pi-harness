# pi-harness

Measured cost and context optimizations for the [Pi](https://pi.dev) coding agent, running DeepSeek inside T3 Code.

Every change here has to beat a baseline in an experiment before it stays.

| Experiment | Result |
|---|---|
| [001: T3 tool prefix](docs/experiments/001-t3-tool-prefix.md) | Starting prompt 22.4k → 4.4k tokens; short-task cost −78% |

## Install

```bash
pi install git:github.com/Nikodem5/pi-harness   # undo: pi remove git:github.com/Nikodem5/pi-harness
```

Applies to new Pi sessions, including Pi threads in T3 Code.

## What it does

- **Tool filter** (`src/extension.ts`, `src/tool-filter.ts`): hides T3 Code's optional tools until the model finds one with `tool_search`. To always declare another tool, add it to `ALWAYS_DECLARED`.
- **Usage report** (`src/report.ts`): cost per session and per model, with DeepSeek's off-peak rates, which Pi's own cost figures ignore. Compaction has its own column.
- **Compaction record** (`src/compaction.ts`): runs Pi's own compaction and saves which model wrote the summary, which Pi leaves out, so the report can price it.

```bash
npm run report -- --days 7    # add --json for raw data
```

## Develop

```bash
npm install
npm run check          # types
npm test               # unit tests, plus the real Pi and T3 extension against fake servers; free
npm run bench:prefix   # live A/B on DeepSeek Flash; costs about $0.03
```

The integration tests need T3 Code's Pi extension on the machine and are skipped without it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Every change goes through a pull request.

## License

[MIT](LICENSE)
