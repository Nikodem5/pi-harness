# Factory

Turns an idea into a reviewed pull request. You answer questions and decide the structure, and a team of agents does the rest. It runs in [T3 Code](https://t3.codes), because each role uses a different model.

**Status:** first version. The words are defined in the [glossary](../GLOSSARY.md).

## How it works

```mermaid
flowchart TD
  you([You]) <-->|questions, structure| planner[Planner]
  planner -->|approved plan| dispatcher[Dispatcher + script]
  dispatcher --> tests[Test writer]
  tests -->|ticket tests| coders[Coders, up to 3 at once]
  coders -->|check passes| reviewer[Reviewer, new for each ticket]
  reviewer -->|proven bug, at most 2 rounds| coders
  reviewer -->|no proven bug| branch[Feature branch]
  tests -->|feature tests| branch
  branch -->|all tickets merged| pr[Pull request]
  pr --> you2([You merge])
```

1. Type `/factory` and your idea in a new thread. The **planner** asks questions in rounds, shows the options for the structure, and writes the tickets. Nothing starts before you approve them.
2. The planner opens a new thread for the **dispatcher** and is finished.
3. The **test writer** writes tests for every ticket and for the whole feature.
4. **Coders** build the tickets, up to three at a time, each in its own worktree.
5. A new **reviewer** checks each ticket. A bug counts only with a test that proves it.
6. The script merges finished tickets into the feature branch, one at a time, and runs the check again after each.
7. When the feature tests pass, you get one pull request. Only you merge it.

If a ticket still has a proven bug after two fix rounds, or an agent says it can't be done, the dispatcher asks you.

## Why it is built this way

- **A script decides, not an agent.** In [experiment 002](experiments/002-one-ticket.md) a large model looked after one coder, and that cost about 90 times more than the coder. Here the dispatcher is a cheap model that starts what the script names.
- **Every role starts fresh.** A model rereads its whole conversation with every call, so the long planning chat ends with the plan. Later agents get only what they need, as files.
- **Tests come first, from someone else.** A coder who writes the tests repeats their own misunderstandings in them.
- **Coders see their ticket tests but not the feature tests.** They can fix failures themselves, and something independent is still left at the end.
- **A bug needs a proof.** It stops reviews from going around in circles over opinions, and the proof stays in the project as a test.
- **Tickets that run together can't share files.** The script refuses a plan where they do.
- **It never touches your checkout.** Agents work in their own worktrees. The run is stored in `~/.factory/<project>/<name>`.

## Set up

You need T3 Code, Git, Node.js 24 or newer, and the [GitHub CLI](https://cli.github.com) for issues and pull requests.

```bash
git clone https://github.com/Nikodem5/pi-toolbelt
cd pi-toolbelt
npm run install:factory
```

This links the skill into `~/.agents/skills` (Pi, Gemini) and `~/.claude/skills` (Claude Code). Delete the `factory` link there to remove it.

## Models

[`skills/factory/models.json`](../skills/factory/models.json) lists the models of each role. To change a role, put your own list for it in `~/.factory/models.json`.

A role can have several models. New coding jobs go to the one that this run has used least, so three tickets at once run on three models. If an agent ends without handing in anything, the next one uses another model from the list.

The planner is whatever model you start `/factory` with.

## Tried so far

One live run on a toy project (2026-12-29): a small price library with one foundation ticket and two parallel ones, and a plan written by hand.

| Role | Model | Agents | Cost |
|---|---|---|---|
| Dispatcher | DeepSeek Flash | 1, 31 calls | $0.007 |
| Test writer | Claude Opus 5.6 | 1 | about $1.13 |
| Coders | DeepSeek Flash, Claude Sonnet 5.6, Gemini Helium | 3 | Flash $0.004, others not priced |
| Reviewers | Claude Opus 5.6 | 3 | about $1.53 |

It took 6 minutes. Every ticket passed its first review, and separate edge cases tried by hand found no bug. Opus costs are list prices; the run used a subscription.

Reviews of files with about 40 lines cost $0.50 each, mostly for the agent's starting prompt and not for the code. So prefer fewer, larger tickets.

Tested only with scripted agents, not live: fix rounds, tickets that don't fit together, and stopping for the user. Not tested yet: creating issues and the pull request, and the planner's handover.

## Limits

- Feature tests aren't secret. They are on the same computer, and nothing stops a coder from searching for them.
- Reviewers see one ticket at a time. Only the feature tests check that the parts fit together.
- One big ticket can be cheaper than three small ones, because every ticket needs a review.
- T3 Code keeps the agents' worktrees after a run. Remove them there or with `git worktree remove`.
- If T3 Code or the computer stops, tell the dispatcher to run `next`. An agent that was working is not restarted by itself.
