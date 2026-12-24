# aiwiki-guide

Small hooks and on-demand skills that guard against common AI coding mistakes. Based on [AiWiki](https://xuebinma.github.io/AIWiki/en/).

**Status: alpha.** Works in Claude Code and Codex. Needs Node.js 18 or later on your `PATH`.

## Try it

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
| `guard-tests` | An edit weakens a test file tracked by git: fewer assertions, a new skip or `only`, an assertion that always passes, or a hand-edited snapshot | Claude Code asks you first and says what changed. Codex works differently, see below |
| `verify-reminder` | The AI is about to finish, and code changed after the last test, build, or type check | Reminds it once to run the check or say what is unverified |
| `reinject` | Context was compacted and `.aiwiki/constraints.md` exists | Gives the AI your saved constraints again, word for word |

Codex hooks cannot show a prompt. There, `guard-tests` refuses the change and tells Codex to explain it and ask you. Once you have sent a reply, the same change goes through. This proves that you replied, not that you agreed, so say no clearly if you mean no.

To switch a hook off in a project, create `.aiwiki/guide.json`:

```json
{"hooks": {"guard-tests": false}}
```

## Skills

In Claude Code, type the name with a leading `/`. In Codex, mention it by name.

- `aiwiki-guide:start-coding-task`: settle ambiguity and scope before writing code
- `aiwiki-guide:debug-failing-code`: find the cause before changing code
- `aiwiki-guide:verify-before-done`: check the work and report what is not verified

## Limits

- `guard-tests` compares text patterns, so it can misjudge. It does not notice a changed expected value, such as `toBe(3)` becoming `toBe(4)`, and it cannot see edits made through shell commands or scripts.
- `verify-reminder` knows that a check ran, not that it passed or covered the change. It also misses code changed through shell commands.
- Skills are guidance. The AI may not load or follow them every time.
- In runs where nobody can answer a prompt, such as `claude -p` or `codex exec`, an edit that `guard-tests` asks about is refused. Switch the hook off there if that gets in the way.
- Not tested on Windows.

It does not block dangerous commands. For force pushes, secret files, and destructive shell commands, pair it with [agent-guard](https://github.com/XuebinMa/agent-guard).

## Privacy

Everything runs locally and nothing is sent anywhere. Per-session logs hold event names and hashes only, never code, commands, paths, or messages, and are deleted after seven days.

## License

MIT. The AiWiki content it links to is CC BY-SA 4.0.
