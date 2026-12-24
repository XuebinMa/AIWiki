# aiwiki-guide

Small hooks and on-demand skills that guard against common AI coding mistakes. Based on [AiWiki](https://xuebinma.github.io/AIWiki/en/).

**Status: alpha.** Claude Code only for now; Codex support is next. Needs Node.js 18 or later on your `PATH`.

## Try it

From a checkout of this repository:

```bash
claude --plugin-dir ./plugin
```

## Hooks

| Hook | When it acts | What it does |
| :-- | :-- | :-- |
| `guard-tests` | An edit weakens a test file tracked by git: fewer assertions, a new skip or `only`, an assertion that always passes, or a hand-edited snapshot | Asks you first and says what changed |
| `verify-reminder` | Claude is about to finish, and code changed after the last test, build, or type check | Reminds Claude once to run the check or say what is unverified |
| `reinject` | Context was compacted and `.aiwiki/constraints.md` exists | Gives Claude your saved constraints again, word for word |

Nothing is blocked outright. To switch a hook off in a project, create `.aiwiki/guide.json`:

```json
{"hooks": {"guard-tests": false}}
```

## Skills

- `/aiwiki-guide:start-coding-task`: settle ambiguity and scope before writing code
- `/aiwiki-guide:debug-failing-code`: find the cause before changing code
- `/aiwiki-guide:verify-before-done`: check the work and report what is not verified

## Limits

- `guard-tests` compares text patterns, so it can misjudge. It does not notice a changed expected value, such as `toBe(3)` becoming `toBe(4)`, and it cannot see edits made through shell commands or scripts.
- `verify-reminder` knows that a check ran, not that it passed or covered the change. It also misses code changed through shell commands.
- Skills are guidance. Claude may not load or follow them every time.
- In runs where nobody can answer a prompt, such as `claude -p`, an edit that `guard-tests` asks about is refused.

It does not block dangerous commands. For force pushes, secret files, and destructive shell commands, pair it with [agent-guard](https://github.com/XuebinMa/agent-guard).

## Privacy

Everything runs locally and nothing is sent anywhere. Per-session logs hold event names only, never code, commands, or paths, and are deleted after seven days.

## License

MIT. The AiWiki content it links to is CC BY-SA 4.0.
