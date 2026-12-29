# Contributing

Ideas, bug reports and experiments are welcome. For anything bigger than a small fix, open an issue first so we can agree on the approach.

## The main rule

An optimization has to beat a baseline before it stays. If your change claims to save tokens or money, measure it:

1. Compare it with the current `main`, with the same tasks and model, and at least three runs each.
2. Check that the tasks still pass. A cheaper run that fails is not a saving.
3. Write it up in `docs/experiments/NNN-name.md`, including its limits. [Experiment 001](docs/experiments/001-t3-tool-prefix.md) shows the format.

A result that shows no improvement is worth publishing too.

## Pull requests

Nobody pushes to `main` directly, maintainers included.

1. Branch from `main` (or fork) and keep the PR to one change.
2. Run `npm run check` and `npm test`. Add a test when behavior changes.
3. Give the PR a title that says what it does, like "Count compaction cost in the usage report". The title and description become the commit message.
4. The `check` job must pass, and the branch must be up to date with `main`. PRs are squash-merged.

The integration tests need T3 Code's Pi extension, so CI skips them. If you change the extension or the tool filter, run them on a machine with T3 Code, or say in the PR that you couldn't.

## Never commit

- API keys or tokens
- Raw session files or benchmark output (`bench/results/` is ignored): they can contain private prompts and code
