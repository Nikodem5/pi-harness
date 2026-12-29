# Experiments

Every optimization in pi-thrift starts here. It stays only if it beats a baseline and the tasks still pass.

| # | Question | Result | Status |
|---|---|---|---|
| [001](001-t3-tool-prefix.md) | Does hiding T3 Code's optional tools lower cost without breaking tasks? | First request 22.4k → 4.4k tokens. Cost −78% on a coding task, −55% when a hidden tool is needed. | Shipped |

## How savings are measured

1. **Look first.** Find where the tokens go in real sessions before changing anything.
2. **Change one thing.** The baseline and the change run the same tasks, on the same model, at the same time.
3. **Run it live.** Real Pi and a real model, at least three runs each.
4. **Check the outcome.** A script decides whether each task passed. A cheaper run that fails is not a saving.
5. **Report the limits.** Say what the numbers can't show, and publish results that didn't work too.

Raw session files stay private because they can contain prompts and code.

## Add one

Copy [TEMPLATE.md](TEMPLATE.md) to `NNN-short-name.md`, add a row above and open a pull request.
