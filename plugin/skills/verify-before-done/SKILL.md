---
name: verify-before-done
description: Check finished code and report honestly what was and was not verified. Use before saying a task is done, committing, or opening a pull request. 说「完成」、提交代码或开 PR 之前使用。
---

# Verify before saying done

"It looks right" is not a result. Reply in the user's language.

## 1. Run it

- Run the check that covers the change, then the wider tests for code that depends on it.
- Exercise the behaviour itself where you can: call the endpoint, run the command, open the page.
- Try at least one input that should fail, and one at a boundary.
- Read the output. "0 tests collected", skipped tests, and cached results are not passes.

## 2. Read the whole diff

For every hunk, ask which part of the request needs it. Look for:

- Unrelated edits, leftover debugging code, and generated or temporary files.
- Weakened or skipped tests, and errors that are now hidden.
- Callers, documentation, comments, and migrations that no longer match.
- Secrets, and new dependencies the task did not need.

Undo your own changes that do not belong. Leave the user's changes alone.

## 3. Look for what broke elsewhere

Search for other uses of each function, type, schema, or setting you changed, and confirm they still work.

## 4. Report

- **Changed**: what now behaves differently.
- **Verified**: the exact commands or steps, and their results.
- **Not verified**: what you did not or could not check, and why.
- **Needs attention**: risks, follow-ups, and changed test expectations with the reason.

Never describe a check you did not run, and do not call the work done while a required check fails. If you commit, keep it to one logical change with a message that says why.

## Background

- https://xuebinma.github.io/AIWiki/en/testing/trust-then-verify/
- https://xuebinma.github.io/AIWiki/en/acceptance-release/missing-regression/
- https://xuebinma.github.io/AIWiki/en/acceptance-release/demo-works-ship-it/
- https://xuebinma.github.io/AIWiki/en/implementation/git-hygiene/
