---
name: debug-failing-code
description: Find the root cause of a bug, failing test, or error before changing code. Use when something fails, or when an earlier fix did not work. 修 bug、测试失败、报错、改了几次还不行时使用。
---

# Debug failing code

Work from what actually ran, not from what looks plausible. Reply in the user's language.

## 1. Reproduce

Run the smallest command that shows the failure and read its full output. If you cannot reproduce it, say so and collect more evidence. Do not patch a guess.

## 2. Explain the cause before editing

Write down:

- **Cause**: which code produces the wrong result, and how.
- **Evidence**: the line of output, value, or trace that supports it.
- **Check**: what you would expect to see if this explanation were wrong.

If the evidence fits several causes, run a check that separates them.

## 3. Fix the cause

- Change one thing at a time and rerun the reproduction.
- Do not hide the failure: no empty catch blocks, swallowed errors, silent defaults, blanket retries, or longer timeouts without evidence that time is the problem.
- Do not make a test pass by weakening it. Change an expectation only when the intended behaviour changed, and say which requirement says so. If the test itself is wrong, explain why before editing it.

## 4. Two failed attempts means stop

After two fixes based on the same idea fail:

1. Undo your own failed edits. Keep the user's changes.
2. List what the attempts ruled out.
3. Question the assumption they shared. Read code you skipped, check versions and configuration, or compare with a case that works.
4. If you have no new evidence, report what you know and what you need from the user.

## 5. Close it out

- Rerun the original reproduction, then the related tests.
- Add a test that fails without the fix, when the project has tests.
- Report the cause, the fix, the commands you ran, and anything still unexplained.

## Background

- https://xuebinma.github.io/AIWiki/en/implementation/degenerative-debugging-loops/
- https://xuebinma.github.io/AIWiki/en/implementation/swallowing-errors/
- https://xuebinma.github.io/AIWiki/en/testing/gaming-tests/
