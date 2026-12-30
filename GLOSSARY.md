# Glossary

One word for each thing in this project. Code, issues and docs use these words. When a word is missing or unclear, change it here first.

**Harness**: The program around a model. It builds each request, runs tools and stores the history. Pi is one.

**Extension**: Code that Pi loads to change its behavior. pi-toolbelt is one.

**Tool filter**: The part of pi-toolbelt that hides T3 Code's optional tools until the model needs one.

**Starting prompt**: Everything in the first request of a session, before the model has done anything. Measured as starting tokens.
_Avoid_: system prompt (only a part of it)

**Session**: One recorded Pi conversation, stored in one file.

**Compaction**: Replacing old messages with a summary when a session gets too long. The summary is a paid model call.

**Usage report**: What recorded sessions cost, per session and model.

**Experiment**: A measured answer to a question about these tools, published in `docs/experiments/`.
