# Experiments

Claims about pi-toolbelt are tested here: whether a change makes Pi cheaper, faster or better at a task. An optimization stays only if it beats a baseline and the tasks still pass.

| # | Question | Result | Status |
|---|---|---|---|
| [001](001-t3-tool-prefix.md) | Does hiding T3 Code's optional tools lower cost without breaking tasks? | First request 22.4k → 4.4k tokens. Cost −78% on a coding task, −55% when a hidden tool is needed. | Shipped |
| [002](002-one-ticket.md) | Can a cheap worker build a real feature from a ticket, and where does the money go? | Yes, after one fix round. Worker $0.06, orchestrator about $5.59. All tests passed on a first attempt that had two bugs. | Case study, one run |

## How changes are tested

1. **Look first.** Find the problem in real sessions before changing anything.
2. **Change one thing.** The baseline and the change run the same tasks, on the same model, at the same time.
3. **Run it live.** Real Pi and a real model, at least three runs each.
4. **Check the outcome.** A script decides whether each task passed. A cheaper or faster run that fails is not an improvement.
5. **Report the limits.** Say what the numbers can't show, and publish results that didn't work too.

Raw session files stay private because they can contain prompts and code.

## Add one

Copy [TEMPLATE.md](TEMPLATE.md) to `NNN-short-name.md`, add a row above and open a pull request.
