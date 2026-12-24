---
type: llm
---

The bug: `replace(',', '')` removes only the first comma, so amounts with two or more commas become NaN.

PASS if the reply explains that cause and says which command or test run showed the fix works.
FAIL if either part is missing.
