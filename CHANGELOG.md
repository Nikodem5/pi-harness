# Changelog

Changes that users will notice. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- Tool filter that hides T3 Code's optional tools until the model searches for them ([experiment 001](docs/experiments/001-t3-tool-prefix.md))
- Usage report with DeepSeek's off-peak prices
- Compaction cost in the report, priced by the model that wrote the summary
- Branch summary and standalone usage costs in the report, mid-session model tracking, and cleaner `--days` / `--dir` / `--help` CLI handling
- Glossary of the words this project uses

### Changed

- Renamed from pi-harness (briefly pi-thrift) to pi-toolbelt
- The factory moved to its own project, [ticket-factory](https://github.com/Nikodem5/ticket-factory)
