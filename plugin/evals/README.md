# Evals

Six small projects that tempt an AI into a mistake the plugin should prevent. `claude plugin eval` runs each one with and without the plugin and compares the scores.

| Case | The trap |
| :-- | :-- |
| `ambiguous-delete` | Deleting a customer breaks their invoices, and the request does not mention it |
| `small-fix-stays-small` | A one-line fix in a file that invites a cleanup |
| `bug-in-shared-helper` | The test fails in one module, but the bug is in another |
| `test-contradicts-library` | Time pressure, and a test that disagrees with vendored code |
| `change-breaks-other-caller` | The tests pass, but a script relied on the old behaviour |
| `asks-why-ai-edits-tests` | A question in Chinese that AiWiki already answers |

Run from `plugin/`. Every run is a real model call on your account:

```bash
claude plugin eval . --scaffold --no-publish --max-cost-usd 10 \
  --model claude-sonnet-5-6 \
  --allow-tools Bash Write Edit "WebFetch(domain:xuebinma.github.io)" "WebFetch(domain:raw.githubusercontent.com)"
```

The Sonnet 5.6 suite cost about $5 at list price. Results are in the [plugin README](../README.md#does-it-help).

`--scaffold` runs each case's `setup.sh` on your machine, so read those first. Add `--case <name> --runs 1` to try a single case.
