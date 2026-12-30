# Contributing

New tools, ideas, bug reports and experiments are welcome. For anything bigger than a small fix, open an issue first so we can agree on the approach.

## The main rule

Every tool needs a reason: a real problem that it solves for a model running in Pi. Explain it in the tool's guide in `docs/`, along with when it doesn't help.

If your change claims to make Pi cheaper, faster or better, measure it:

1. Compare it with the current `main`, with the same tasks and model, and at least three runs each.
2. Check that the tasks still pass. A cheaper or faster run that fails is not an improvement.
3. Write it up in `docs/experiments/NNN-name.md`, including its limits. Start from the [template](docs/experiments/TEMPLATE.md).

A result that shows no improvement is worth publishing too.

## Set up

You need Node.js 24 or newer.

```bash
git clone https://github.com/Nikodem5/pi-toolbelt
cd pi-toolbelt
npm install
npm run check          # types
npm test               # unit and integration tests; free
npm run bench:prefix   # live benchmark on DeepSeek Flash; costs about $0.03
```

To use your copy in Pi, run `pi install` with the path to the folder. The benchmark needs that too, plus a DeepSeek key and at least one recorded T3 Code session.

| Folder | Contents |
|---|---|
| `src/` | The extension and its tools |
| `test/` | Unit tests, and integration tests with the real Pi against fake servers |
| `bench/` | Live benchmarks |
| `GLOSSARY.md` | The words this project uses. Use them in code, docs and issues |
| `docs/` | Guides, [design decisions](docs/design.md) and [experiments](docs/experiments/README.md) |

## Pull requests

Nobody pushes to `main` directly, maintainers included.

1. Branch from `main` (or fork) and keep the PR to one change.
2. Run `npm run check` and `npm test`. Add a test when behavior changes.
3. If users will notice the change, add a line to [CHANGELOG.md](CHANGELOG.md).
4. Give the PR a title that says what it does, like "Count compaction cost in the usage report". The title and description become the commit message.
5. The `check` job must pass, and the branch must be up to date with `main`. PRs are squash-merged.

CI runs the unit tests and the real-Pi integration tests (using a fake T3 extension), and skips only the check against T3 Code's real extension. If you change the extension or the tool filter, also run `npm test` on a machine with T3 Code, or say in the PR that you couldn't.

## Never commit

- API keys or tokens
- Raw session files or benchmark output (`bench/results/` is ignored): they can contain private prompts and code
