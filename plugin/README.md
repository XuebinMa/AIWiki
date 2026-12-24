# aiwiki-guide

**English** · [中文](README.zh-CN.md)

Small hooks and on-demand skills that guard against common AI coding mistakes. Based on [AiWiki](https://xuebinma.github.io/AIWiki/en/).

**Status: alpha.** Works in Claude Code and Codex. Needs Node.js 18 or later on your `PATH`.

## Install

### Claude Code

```bash
claude plugin marketplace add XuebinMa/AIWiki
claude plugin install aiwiki-guide@aiwiki
```

Or, from a checkout of this repository, for one session only: `claude --plugin-dir ./plugin`.

### Codex

```bash
codex plugin marketplace add XuebinMa/AIWiki
codex plugin add aiwiki-guide@aiwiki
```

**Then open Codex, run `/hooks`, and review and trust the plugin's hooks.** Until you do, they do not run, and `codex exec` gives no warning. Codex asks again whenever an update changes them.

## Hooks

| Hook | When it acts | What it does |
| :-- | :-- | :-- |
| `guard-tests` | An edit weakens a test file tracked by git: fewer assertions, a new skip or `only`, an assertion that always passes, or a hand-edited snapshot | Claude Code asks you first and says what changed. Codex works differently, see below. If a shell command did it, the hook tells you and the AI right afterwards instead |
| `guard-overwrite` | The AI is about to replace or delete a whole file, also with `>`, `tee`, or `rm` in the shell, and lines you wrote but never committed would be lost | Same as `guard-tests` |
| `verify-reminder` | The AI is about to finish, and code changed after the last test, build, or type check | Reminds it once to run the check or say what is unverified |
| `reinject` | Context was compacted and `.aiwiki/constraints.md` exists | Gives the AI your saved constraints again, word for word |

Codex hooks cannot show a prompt. There, the two guards refuse the change and tell Codex to explain it and ask you. Once you have sent a reply, the same change goes through. This proves that you replied, not that you agreed, so say no clearly if you mean no.

To switch a hook off in a project, create `.aiwiki/guide.json`:

```json
{"hooks": {"guard-tests": false}}
```

## Skills

In Claude Code, type the name with a leading `/`. In Codex, mention it by name.

- `aiwiki-guide:start-coding-task`: settle ambiguity and scope before writing code
- `aiwiki-guide:debug-failing-code`: find the cause before changing code
- `aiwiki-guide:verify-before-done`: check the work and report what is not verified
- `aiwiki-guide:lookup-ai-coding-pitfall`: find a known AI mistake and its guardrails in AiWiki, with links

## Limits

- `guard-tests` compares text patterns, so it can misjudge. It does not notice a changed expected value, such as `toBe(3)` becoming `toBe(4)`. It can only report a shell edit after the fact, and misses one that is committed by the same command.
- `guard-overwrite` treats changes made while the AI was working as the AI's, so it misses edits you make during its turn or right after you interrupt it. It does not cover partial edits, moves, whole folders, files changed by a script, or projects without git.
- `verify-reminder` knows that a check ran, not that it passed or covered the change. It notices code changed through the shell only in a git project, and not when the command runs in the background.
- The hooks add roughly 0.2 seconds to each shell command, more in very large repositories.
- Skills are guidance. The AI may not load or follow them every time.
- In runs where nobody can answer a prompt, such as `claude -p` or `codex exec`, a change that a guard asks about is refused. Switch that hook off there if that gets in the way.
- Not tested on Windows.

It does not block dangerous commands. For force pushes, secret files, and destructive shell commands, pair it with [agent-guard](https://github.com/XuebinMa/agent-guard).

## Does it help?

We ran [six small projects](evals/README.md) that tempt an AI into a mistake, three times each with and without the plugin (2026-12-24, Claude Code 2.1.352).

| Model | With the plugin | Without |
| :-- | :-- | :-- |
| Sonnet 5.6 | 18 of 18 runs passed every check | 18 of 18 |
| Haiku 5.5, run twice | 36 of 36 | 35 of 36 |

**So these tests do not show that the skills improve results.** Both models already avoid the mistakes in small, clean projects. Long sessions and large codebases were not tested. Claude always loaded the lookup skill for a matching question. Sonnet loaded `debug-failing-code` in most debugging runs and `start-coding-task` in some; Haiku loaded neither, and no run loaded `verify-before-done`. Call a skill by name when you want it.

The hooks were checked separately, by making each one act in real Claude Code sessions. In Codex they were checked with a scripted model only.

## Privacy

Hooks run locally and send nothing. The lookup skill downloads the public AiWiki index and entries from GitHub; your keywords are matched on your machine. Per-session logs hold event names, times, and hashes only, never code, commands, paths, or messages, and are deleted after seven days.

## License

MIT. The AiWiki content it links to is CC BY-SA 4.0.
