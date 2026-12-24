---
name: start-coding-task
description: Clarify and scope a coding task before writing code. Use when starting a feature, refactor, or any change beyond a small fix, or when a request is ambiguous. 开始开发任务、需求有歧义、动手写代码之前使用。
---

# Start a coding task

Settle what would change the result, then build only that. Reply in the user's language.

## 1. Look before asking

Read the code, docs, and conventions the task touches. Drop every question the repository already answers.

## 2. Ask only what changes the outcome

A question is worth asking when two reasonable readings lead to different behaviour, data, permissions, or public interfaces.

- Ask all such questions in one message, each with the option you recommend and what it affects.
- For cheap, reversible details, follow the project's convention and say what you assumed.
- If nothing important is open, skip the questions and continue.

Never fill a gap with invented input: no made-up credentials, endpoints, sample data, or business rules presented as real. Name what is missing.

## 3. State the brief

Before the first edit, write a few lines:

- **Goal**: the behaviour that will exist afterwards.
- **In scope**: files or modules you expect to change.
- **Not doing**: tempting extras you will leave out.
- **Assumptions**: anything the user has not confirmed.
- **Done when**: the command or observation that proves it works.

For small, clear work, one or two sentences are enough. Wait for approval only if the user asked for it, or if the plan involves something hard to undo.

## 4. Save rules that must outlive this conversation

When the user states a lasting limit, such as "don't touch the billing tables", offer to add it to `.aiwiki/constraints.md` in their words. The plugin gives that file back to you after context compaction. Keep it short, and remove rules that no longer apply. It is a reminder, not enforcement: for limits that must never be broken, suggest permissions or a hook.

## 5. Stay inside the brief

- Make the smallest change that meets the goal. Updating callers, types, and tests that the change requires is part of the task.
- Leave unrelated renames, reformatting, upgrades, and cleanup alone. List them as suggestions at the end.
- If you find the brief was wrong, say so before changing direction.

## Background

- https://xuebinma.github.io/AIWiki/en/requirements/llm-forces-solutions/
- https://xuebinma.github.io/AIWiki/en/requirements/vague-as-clear/
- https://xuebinma.github.io/AIWiki/en/requirements/requirement-gold-plating/
- https://xuebinma.github.io/AIWiki/en/implementation/over-editing-scope-creep/
