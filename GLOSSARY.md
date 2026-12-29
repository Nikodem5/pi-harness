# Glossary

One word for each thing in this project. Code, skills, issues and docs use these words. When a word is missing or unclear, change it here first.

## Factory: the work

**Feature**: Something the user wants to add or change in a project. It becomes one feature issue, one feature branch and one pull request.
_Avoid_: epic, project

**Feature issue**: The issue that describes the whole feature. Its tickets are sub-issues.
_Avoid_: epic, parent issue, spec

**Ticket**: A part of a feature that one coder builds and that can be checked on its own.
_Avoid_: task, slice, story

**Foundation ticket**: The first ticket. It creates what several other tickets share, and blocks them.
_Avoid_: skeleton, setup ticket

**Plan**: The feature, its tickets and the commands that check them, as files. Fixed when the user approves it.

**Run**: One plan going through the factory, named `project/name`.
_Avoid_: session, pipeline

**Job**: One piece of work for one agent, such as `redeem-review-2`. A ticket needs at least two: a coding job and a review job.
_Avoid_: task (T3 Code's word for a delegated agent)

## Factory: the roles

A role is what an agent does. A model is what it runs on. Each role has a list of models, and any role can move to another model.

**Planner**: Asks the user questions, settles the structure and writes the plan. Talks to the user.
_Avoid_: ticket creator, architect

**Dispatcher**: Starts the agents that the script names. Decides nothing.
_Avoid_: orchestrator, mediator, manager

**Test writer**: Writes all tests before there is code.
_Avoid_: tester

**Coder**: Builds one ticket.
_Avoid_: worker, implementer

**Reviewer**: Looks for bugs in one finished ticket. Never the agent that wrote the code.

**Script**: `skills/factory/scripts/factory.ts`. It keeps the state of a run, checks work, merges tickets and decides the next step.

## Factory: quality

**Ticket tests**: Tests for one ticket. Its coder sees them and can't change them.

**Feature tests**: Tests for the whole feature. Coders don't see them until all tickets are merged.
_Avoid_: hidden tests, epic tests

**Check**: The project's own commands, the locked tests and the file limits. A script decides whether it passes.
_Avoid_: verification, validation

**Bug**: Behavior that contradicts the ticket or the feature, or breaks what worked before. Counts only with a proof.

**Proof**: A test that fails because of a bug. The next coder has to make it pass.

**Note**: Anything from a review that isn't a proven bug. Doesn't hold up a ticket.
_Avoid_: finding, comment

**Fix round**: A coder gets a ticket back with something to solve. A ticket has at most two.
_Avoid_: retry, iteration

**Stopped**: A ticket that needs a decision from the user.
_Avoid_: failed, blocked (a blocked ticket waits for another ticket)

**Feature branch**: The branch that collects merged tickets. The user merges it into the main branch.
_Avoid_: integration branch

## Pi tools

**Harness**: The program around a model. It builds each request, runs tools and stores the history. Pi is one.

**Extension**: Code that Pi loads to change its behavior. pi-toolbelt is one.

**Tool filter**: The part of pi-toolbelt that hides T3 Code's optional tools until the model needs one.

**Starting prompt**: Everything in the first request of a session, before the model has done anything. Measured as starting tokens.
_Avoid_: system prompt (only a part of it)

**Session**: One recorded Pi conversation, stored in one file.

**Compaction**: Replacing old messages with a summary when a session gets too long. The summary is a paid model call.

**Usage report**: What recorded sessions cost, per session and model.

**Experiment**: A measured answer to a question about these tools, published in `docs/experiments/`.
